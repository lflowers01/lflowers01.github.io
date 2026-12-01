"""HTTP contract for the website inquiry function; Redis and Resend are stubbed."""
from contextlib import contextmanager
from http.server import ThreadingHTTPServer
import json
import os
import threading
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from api.inquiry import handler

ENV = {'RESEND_API_KEY': 're_test_only_secret', 'KV_REST_API_TOKEN': 'kv-test-only-secret'}
VALID = {'name': 'Ada', 'email': ' Ada@Example.com ', 'inspiration': 'https://example.org, calm and minimal',
         'photos': 'I have photos', 'maintenance': 'Not sure', 'website': ''}


@contextmanager
def server():
    http = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    thread = threading.Thread(target=http.serve_forever, daemon=True)
    thread.start()
    try:
        yield f'http://127.0.0.1:{http.server_port}/api/inquiry'
    finally:
        http.shutdown()
        http.server_close()
        thread.join()


def post(url, data, origin='https://lucasflowers.net', raw=None):
    body = raw if raw is not None else json.dumps(data).encode()
    request = Request(url, data=body, headers={'Content-Type': 'application/json', 'Origin': origin})
    try:
        with urlopen(request) as response:
            return response.status, response.read().decode()
    except HTTPError as error:
        with error:
            return error.code, error.read().decode()


class InquiryTests(unittest.TestCase):
    def setUp(self):
        patches = [patch.dict(os.environ, ENV), patch('api.inquiry.redis_command', return_value=1),
                   patch('api.inquiry.send_email')]
        started = [p.start() for p in patches]
        self.redis, self.send = started[1], started[2]
        for p in patches:
            self.addCleanup(p.stop)

    def test_valid_inquiry_sends_one_email_with_reply_to(self):
        with server() as url:
            status, body = post(url, VALID)
        self.assertEqual((status, json.loads(body)), (200, {'ok': True}))
        self.send.assert_called_once()
        payload = self.send.call_args.args[0]
        self.assertEqual(payload['to'], ['lucas@lucasflowers.net'])
        self.assertEqual(payload['reply_to'], 'ada@example.com')
        self.assertEqual(payload['from'], 'Website inquiry <inquiries@lucasflowers.com>')
        self.assertEqual(payload['subject'], 'Website inquiry: Ada')
        self.assertIn('Sites and styles they like: https://example.org, calm and minimal', payload['text'])
        self.assertNotIn('Writing', payload['text'])

    def test_ai_request_needs_no_website_choices(self):
        with server() as url:
            status, _ = post(url, {'name': 'Bo', 'email': 'bo@example.org', 'service': 'ai', 'task': 'Grant reports'})
        self.assertEqual(status, 200)
        payload = self.send.call_args.args[0]
        self.assertEqual(payload['subject'], 'AI help inquiry: Bo')
        self.assertIn('Task to work on: Grant reports', payload['text'])
        self.assertNotIn('Photos', payload['text'])
        with server() as url:
            self.assertEqual(post(url, {'name': 'Bo', 'email': 'bo@example.org', 'service': 'other'})[0], 400)

    def test_spam_trap_returns_ok_without_sending(self):
        with server() as url:
            status, _ = post(url, {**VALID, 'website': 'http://spam.example'})
        self.assertEqual(status, 200)
        self.send.assert_not_called()

    def test_missing_required_or_bad_choice_is_400(self):
        without_email = {k: v for k, v in VALID.items() if k != 'email'}
        with server() as url:
            for data in (without_email, {**VALID, 'email': 'nope'}, {**VALID, 'email': 'a@b'},
                         {**VALID, 'photos': 'Maybe'}, {**VALID, 'writing': "I'd like help"}, {**VALID, 'name': '  '}):
                status, _ = post(url, data)
                self.assertEqual(status, 400, data)
        self.send.assert_not_called()

    def test_long_field_and_large_body_rejected(self):
        with server() as url:
            self.assertEqual(post(url, {**VALID, 'notes': 'x' * 2001})[0], 400)
            self.assertEqual(post(url, None, raw=b'{"notes":"' + b'x' * 16400 + b'"}')[0], 400)
            self.assertEqual(post(url, None, raw=b'not json')[0], 400)
        self.send.assert_not_called()

    def test_live_dotcom_origin_is_accepted(self):
        with server() as url:
            for origin in ('https://www.lucasflowers.com', 'https://lucasflowers.com'):
                self.assertEqual(post(url, VALID, origin=origin)[0], 200, origin)

    def test_foreign_origin_is_403(self):
        with server() as url:
            self.assertEqual(post(url, VALID, origin='https://evil.example')[0], 403)
        self.send.assert_not_called()
        self.redis.assert_not_called()

    def test_rate_limited_is_429(self):
        self.redis.return_value = -1
        with server() as url:
            self.assertEqual(post(url, VALID)[0], 429)
        self.send.assert_not_called()

    def test_send_failure_is_502(self):
        self.send.side_effect = OSError('down')
        with server() as url:
            status, body = post(url, VALID)
        self.assertEqual((status, json.loads(body)), (502, {'error': 'Could not send'}))

    def test_subject_has_no_line_breaks(self):
        with server() as url:
            post(url, {**VALID, 'name': 'Ada\r\nBcc: x@example.com'})
        subject = self.send.call_args.args[0]['subject']
        self.assertNotIn('\n', subject)
        self.assertNotIn('\r', subject)

    def test_secrets_never_in_response(self):
        self.send.side_effect = OSError('re_test_only_secret')
        with server() as url:
            _, body = post(url, VALID)
        self.assertNotIn('re_test_only_secret', body)
        self.assertNotIn('kv-test-only-secret', body)


class SendEmailTests(unittest.TestCase):
    def test_send_email_names_its_user_agent(self):
        # Resend's edge rejects the default Python-urllib agent with 403 "error code: 1010".
        from api.inquiry import send_email
        with patch.dict(os.environ, {'RESEND_API_KEY': 're_test'}), patch('api.inquiry.urlopen') as opened:
            send_email({'to': ['x']})
        request = opened.call_args.args[0]
        self.assertNotIn('Python-urllib', request.get_header('User-agent') or 'Python-urllib')

    def test_send_email_refuses_without_key(self):
        from api.inquiry import send_email
        with patch.dict(os.environ, {'RESEND_API_KEY': ''}), patch('api.inquiry.urlopen') as opened:
            with self.assertRaises(ValueError):
                send_email({'to': ['x']})
            opened.assert_not_called()


if __name__ == '__main__':
    unittest.main()
