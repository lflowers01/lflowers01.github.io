"""Website inquiry form: validates, rate-limits, and emails Lucas through Resend. Never logs client details."""
import hashlib
import hmac
from http.server import BaseHTTPRequestHandler
import json
import os
import re
import time
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

SENDER = 'Website inquiry <inquiries@lucasflowers.com>'
RECIPIENT = 'lucas@lucasflowers.net'
MAX_BODY, MAX_FIELD = 16384, 2000
CHOICES = {
    'photos': ('I have photos', "I'll need stock photos", 'Some of each'),
    'maintenance': ('Teach me to edit it myself', "I'd like you to maintain it", 'Not sure'),
}
LABELS = (('name', 'Name'), ('email', 'Email'), ('organization', 'Organization'),
          ('existing_site', 'Existing site'), ('pages', 'Page ideas'), ('inspiration', 'Sites and styles they like'),
          ('photos', 'Photos'), ('finish_date', 'Ideal finish date'), ('maintenance', 'After launch'),
          ('notes', 'Anything else'))
AI_LABELS = (('name', 'Name'), ('email', 'Email'), ('organization', 'Organization'),
             ('task', 'Task to work on'), ('tools', 'AI tools they use now'), ('notes', 'Anything else'))
FIELDS = {key for key, _ in LABELS + AI_LABELS} | {'website', 'service'}
EMAIL = re.compile(r'[^@\s]+@[^@\s]+\.[^@\s]+')
LIMIT_SCRIPT = '''
local client = redis.call('INCR', KEYS[1])
if client == 1 then redis.call('EXPIRE', KEYS[1], 3600) end
local day = redis.call('INCR', KEYS[2])
if day == 1 then redis.call('EXPIRE', KEYS[2], 86400) end
if client > 5 or day > 50 then return -1 end
return 1
'''


# ponytail: duplicated from visits.py so each function deploys alone; share a module if a third function needs it.
def redis_command(command):
    endpoint = os.environ.get('KV_REST_API_URL') or os.environ.get('UPSTASH_REDIS_REST_URL', '')
    token = os.environ.get('KV_REST_API_TOKEN') or os.environ.get('UPSTASH_REDIS_REST_TOKEN', '')
    url = urlsplit(endpoint)
    if url.scheme != 'https' or not url.hostname or not url.hostname.endswith('.upstash.io') or not token:
        raise ValueError('Rate-limit storage is not configured')
    request = Request(endpoint, data=json.dumps(command).encode(), headers={
        'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json',
    }, method='POST')
    with urlopen(request, timeout=4) as response:
        data = json.load(response)
    if not isinstance(data, dict) or 'error' in data or 'result' not in data:
        raise ValueError('Rate-limit storage unavailable')
    return data['result']


def clean(data):
    """Return trimmed fields, or raise ValueError with a message safe to show the visitor."""
    if not isinstance(data, dict) or not set(data) <= FIELDS:
        raise ValueError('Unexpected form fields')
    fields = {}
    for key in FIELDS:
        value = data.get(key, '')
        if not isinstance(value, str):
            raise ValueError('Unexpected form fields')
        value = value.strip()
        if len(value) > MAX_FIELD:
            raise ValueError('An answer is too long')
        fields[key] = value
    fields['email'] = fields['email'].lower()
    if not fields['name']:
        raise ValueError('Please add your name')
    if not EMAIL.fullmatch(fields['email']):
        raise ValueError('Please add a valid email address')
    if fields['service'] not in ('', 'ai'):
        raise ValueError('Unexpected form fields')
    for key, allowed in CHOICES.items():
        if not fields['service'] and fields[key] not in allowed:
            raise ValueError('Please answer every question')
    return fields


def email_payload(fields):
    name = ' '.join(fields['name'].split())[:120]
    ai = fields['service'] == 'ai'
    text = '\n'.join(f'{label}: {fields[key] or "-"}' for key, label in (AI_LABELS if ai else LABELS))
    return {'from': SENDER, 'to': [RECIPIENT], 'reply_to': fields['email'],
            'subject': f'{"AI help" if ai else "Website"} inquiry: {name}', 'text': text}


def send_email(payload):
    key = os.environ.get('RESEND_API_KEY', '')
    if not key:
        raise ValueError('Email is not configured')
    request = Request('https://api.resend.com/emails', data=json.dumps(payload).encode(), headers={
        'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json',
        'User-Agent': 'lucasflowers-inquiry/1.0',  # Resend blocks the default Python-urllib agent
    }, method='POST')
    with urlopen(request, timeout=8) as response:  # urlopen raises HTTPError (an OSError) on non-2xx
        response.read()


class handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass  # No application log of visitor details or credentials.

    def respond(self, status, data):
        body = json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Length', str(len(body)))
        if status == 429:
            self.send_header('Retry-After', '3600')
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        origins = {'https://lucasflowers.net', 'https://www.lucasflowers.net', 'https://lucasflowers.com', 'https://www.lucasflowers.com'}
        if os.environ.get('VERCEL_URL'):
            origins.add('https://' + os.environ['VERCEL_URL'])
        if self.headers.get('Origin') not in (None, *origins) or self.headers.get('Sec-Fetch-Site') == 'cross-site':
            return self.respond(403, {'error': 'Origin not allowed'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= MAX_BODY or self.headers.get('Content-Type', '').split(';')[0] != 'application/json':
                return self.respond(400, {'error': 'Invalid request'})
            fields = clean(json.loads(self.rfile.read(length)))
        except ValueError as error:  # JSONDecodeError and UnicodeDecodeError are ValueErrors too
            message = str(error) if str(error).startswith(('Please', 'An answer', 'Unexpected')) else 'Invalid request'
            return self.respond(400, {'error': message})
        if fields['website']:
            return self.respond(200, {'ok': True})  # Spam trap: look successful, send nothing.
        try:
            token = os.environ.get('KV_REST_API_TOKEN') or os.environ.get('UPSTASH_REDIS_REST_TOKEN', '')
            address = self.headers.get('X-Vercel-Forwarded-For') or self.headers.get('X-Forwarded-For') or self.client_address[0]
            hour, day = int(time.time()) // 3600, int(time.time()) // 86400
            digest = hmac.new(token.encode(), f'{hour}:{address.split(",")[0].strip()}'.encode(), hashlib.sha256).hexdigest()
            if redis_command(['EVAL', LIMIT_SCRIPT, 2, f'lf:{{inquiry}}:client:{hour}:{digest}', f'lf:{{inquiry}}:day:{day}']) == -1:
                return self.respond(429, {'error': 'Too many requests. Please email me instead.'})
            send_email(email_payload(fields))
        except (OSError, ValueError, TypeError):
            return self.respond(502, {'error': 'Could not send'})
        self.respond(200, {'ok': True})
