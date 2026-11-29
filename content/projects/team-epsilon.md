---
title: Team Epsilon
date: '2026-05-01'
tag: High school
status: FRC Team 11100
summary: 'I co-founded a FIRST Robotics team, led it as president, and was its only programmer. I built a vision-based auto-aim that hit about 80% of its shots, and a team where every member learned to build and to lead.'
role: Co-founder, president and lead programmer
image: /assets/archive/team-epsilon.jpg
image_alt: Team Epsilon members posing with their robot in the shop, on the homepage of the team website
---

## At a glance

- **Role:** Co-founder, president and the team's only programmer, May 2025 to May 2026. Now a mentor.
- **Team:** More than ten students from five schools across Phoenix, from Maryvale to Scottsdale.
- **Business:** Wrote the business plan, registered the team as a nonprofit, and raised more than $20,000 through grants and sponsorships.
- **Results:** Rookie All-Star Award at the 2026 Utah Regional, and a Breakthrough Award in the off-season.
- **Tools:** Java (WPILib), PhotonVision, AprilTags, CTRE TalonFX and Kraken X60, swerve drive, simulation.

## Why we started it

I spent three years on school robotics teams before Team Epsilon. They were big teams, and I noticed that only a few students got real engineering experience; most watched. Leadership stayed with the same few people too.

So when my friend Roger suggested we start our own team at the end of junior year, I said yes, even though it seemed impossible. We built it around two rules: every member gets real engineering experience, and every member gets a chance to lead. Everyone trained in CAD, electrical, programming and strategy. Everyone had a defined role, and was expected to explain their work and teach it to someone else.

## Engineering the robot

As the only programmer, I owned every line of robot code. The part I'm proudest of is the auto-aim, because it had to work while the robot was moving and being pushed around.

- **Locating the robot.** Cameras running PhotonVision detect AprilTags on the field and estimate the robot's pose.
- **Aiming.** The turret holds a field-relative angle, so it stays on target while the drivetrain moves and turns underneath it.
- **Solving the shot.** A ballistic kinematics solver picks the launch angle and flywheel speed from the distance, within what the hardware can actually do.

It hit about 80% of its shots in practice.

The bug that taught me the most: the gyro could reset mid-match, and when it did, the turret aimed at the wrong part of the field. I switched aiming to the heading from the cameras, so a gyro reset no longer matters.

Every motor subsystem runs closed-loop control (PID plus feedforward). The swerve drive uses cubic input shaping, so drivers get fine control at low speed and full power when they need it. We didn't have an assembled robot for much of the build, so I developed the vision and control code in simulation first, then calibrated and tuned it on the real robot.

## Leading through setbacks

The first season didn't go smoothly. A grant we were counting on didn't come through, and the robot struggled during summer practice because of design flaws. At our first competition we had a new problem after almost every match.

Instead of finding someone to blame, we treated each failure as an engineering problem: figure out what went wrong, redesign, test again. Because everyone understood more than their own piece of the robot, more people could help fix it. By the end of the off-season we had earned a Breakthrough Award for that progress, and the next season we won Rookie All-Star in Utah.

## What it led to

The part I'm proudest of isn't on the robot. Students from Team Epsilon have gone on to engineering programs including Cornell, Purdue, the University of San Diego and RIT.

I mentor the team now and help remotely with software and the [team website](https://www.teamepsilon.org/), which I built. I get the same excitement from helping someone wire their first drivetrain as I did writing my first lines of code.
