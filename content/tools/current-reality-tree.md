---
title: "Current Reality Tree"
description: "Trace the things going wrong back to the few causes underneath them."
build:
  list: local
---

When a lot is going wrong at once, it's tempting to fix each problem on its own. Goldratt's current reality tree is a way to check whether they share a cause. Click a box to write in it, say what causes what, and the tree arranges itself. It runs in your browser, and the address bar always holds a link to the tree you've drawn.

{{< current-reality-tree >}}

## What it is

The current reality tree is the first of Eliyahu Goldratt's thinking processes, the tools that grew out of the Theory of Constraints. It answers the question *what to change?* Where the [evaporating cloud](/tools/evaporating-cloud/) works on one conflict, the tree takes in a whole situation.

The idea behind it is that symptoms are many and causes are few. A team might have late releases, unhappy customers, tired engineers and slow hiring, and treat them as four problems. Traced back, they often grow from one or two things. Fix one of those and several symptoms go at once. Fix a symptom and the cause grows a new one.

A tree has three kinds of statement:

- **Undesirable effects**, or UDEs, are the symptoms: things that are true now and that you wish weren't. They sit at the top.
- **Root causes** are the statements at the bottom with nothing under them. Asking "why?" there stops being useful, or leaves your control.
- **The core problem** is the root cause that leads to most of the undesirable effects. It's what to work on.

Everything in between is a chain of cause and effect, read from the bottom up.

## How to read it

Every arrow is a sentence: *if* the cause, *then* the effect. When several arrows into a statement are crossed by an ellipse, the causes only work together: *if* this *and* that, *then* the effect. Arrows without an ellipse are separate causes, each enough on its own.

The tool writes these sentences out under the diagram. Read them aloud. If one sounds wrong, either the cause isn't enough, and there's a missing statement to add next to it, or the link isn't real.

Write each statement as something true about the present, the way you'd say it to a colleague: *customers find bugs soon after each release*. Avoid blame and avoid solutions in disguise, like *we don't have enough tests*, which really says *we should write more tests*.

## How to use it

1. **List the undesirable effects.** Write five to ten things that bother you about the situation, one per box (**Add statement** makes a new one), and tick *UDE* on each. Leave out anything you can't see happening.
2. **Ask why.** Click a box and press **Add cause**: a new box appears underneath, already linked, ready for you to write what causes it. Each box's *because of* holds the numbers of its causes, and you can edit it to link boxes you already have. Use `+` between causes that only work together (`5 + 6`) and a comma between causes that are each enough (`5, 7`).
3. **Keep going down.** Ask why of each new statement, until you reach causes that have nothing under them, or that you can't do anything about.
4. **Join the branches.** Look for a statement that causes more than one thing. That's where separate symptoms turn out to share a root.
5. **Read it aloud.** Go through the sentences under the diagram and fix any that don't hold.
6. **Find the core problem.** The root causes list shows how many undesirable effects each cause leads to. The one at the top is your candidate. It often becomes the conflict you take to an evaporating cloud.

Press **Load example** to see a finished tree. It's about the same software team as the cloud example, from further back.

## Saving and sharing

There's no account, and nothing is sent anywhere. The tree is saved in this browser as you type. The address bar always holds the whole tree, so **Copy link** gives you a link that reopens it, for yourself or for anyone you send it to. **Clear** and **Load example** ask you to press twice before they replace what you've written. Removing a statement renumbers the ones after it, and the causes that pointed to them follow.
