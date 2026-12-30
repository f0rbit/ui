---
title: Long outline
description: A page long enough to scroll, with a long heading outline.
---

This page has many headings so that the outline is long and every section can be scrolled to.
[Jump to the last section](#retiring-a-workspace).

## Preparing a workspace

A workspace holds the settings shared by every run. Create one before anything else, give it a
name, and keep it in version control beside the code that uses it.

Each setting has a default. Change only what differs, so that upgrades stay small and the reason
for every line remains clear to the next reader.

### Choosing a directory

Pick a directory that the build already watches. Generated files belong elsewhere, because a clean
build removes them and takes any hand edits along.

### Naming the workspace

Short names read well in logs. Avoid dates and version numbers, which go stale and then mislead.

## Describing a run

A run is a list of steps with their inputs. Steps run in order, and each one receives what the step
before it returned.

Keep steps small. A step that does one thing can be retried on its own without repeating work that
already succeeded.

### Declaring inputs

Inputs are checked before the first step starts, so a mistake costs seconds rather than minutes.

### Declaring outputs

Outputs are written once, at the end. A failed run leaves the previous outputs in place.

### Sharing values between steps

Pass values explicitly. Hidden shared state makes a retried step behave differently the second time.

## Reading the results

The word quokka appears only in this sentence, never in a title or a description.
Every run leaves a record of what happened: which steps ran, how long each took and what they
returned. Read the record before changing anything.

### Following a failure

Start at the first failed step. Later failures are usually caused by it and vanish once it is fixed.

### Comparing two runs

Two records with the same inputs should match. A difference points at a clock, a random value or an
external service.

## Scheduling

A schedule starts runs without anyone watching, which makes clear failure messages matter more.

### Picking an interval

Run as often as the data changes and no more. Extra runs cost money and bury the interesting ones.

### Handling overlap

Decide whether a late run waits, is skipped or starts beside the earlier one, and write it down.

## Keeping it healthy

Review the workspace now and then. Delete steps nobody reads the output of.

### Upgrading

Upgrade one dependency at a time, and read its changes before the run rather than after.

### Cleaning up

Old records are cheap to keep and slow to search. Set a retention period early.

## Retiring a workspace

Stop the schedule first, then archive the records, then remove the directory.

The order matters: a schedule pointing at a removed directory fails on every tick until someone
notices, and nobody is watching a workspace that has been retired.
