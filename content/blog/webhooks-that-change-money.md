---
title: Webhooks that change money, and the bug I shipped in one
description: Idempotency by delivery id, pinning the API version, and the difference between a cancellation request and the end of access. A billing webhook postmortem from a one-person SaaS, including the alarm that cried wolf.
date: 2026-12-29T13:00:00Z
---

A billing webhook is the only code in a small SaaS where a bug silently takes
something from a customer who paid. Mine did exactly that for two weeks, and
the fix is the most useful thing in this post.

## Idempotency first, because retries are guaranteed

Any webhook sender retries on a non-2xx response. So the handler records every
delivery id and returns early on a repeat:

```js
const already = db.prepare('SELECT id FROM webhook_events WHERE id = ?').get(event.deliveryId);
if (already) return { duplicate: true, type: event.type };
```

Without it, a retry of `subscription.canceled` is a second downgrade, and a
retry of a plan change replays a state transition that already happened. The
delivery id is the right key rather than the subscription id, because the same
subscription legitimately produces many events.

## Pin the API version, and know which one your endpoint is on

Polar moved to date-based API versions in 2026. Unpinned requests follow
"Current", and Current moves. So every request we make sends an explicit
`Polar-Version`, and there is a test that fails if the header disappears.

The part that catches people: **webhook payload versions are per endpoint, not
per request.** You can pin every request you send and still receive payloads in
a shape you did not choose, because the dashboard decides that separately.
Check it, write down which version production is actually on, and treat a
change there as a deploy.

## The bug: canceled is not the end

This is the one that cost a customer a month, and the customer was me.

Both events were handled identically:

```js
case 'subscription.canceled':
case 'subscription.revoked': {
  store.updateAccount(account.id, { plan: 'free', status: 'active', period_start: null });
}
```

In Polar, and in most billing systems, `canceled` means the customer asked to
cancel. It normally takes effect at the end of the period they have already
paid for. `revoked` means access has actually ended.

Treating them the same means someone who pays on the 1st and cancels on the 2nd
loses the paid plan instantly, with 29 days paid for. My own account showed
`free` in the database while the provider's dashboard showed an active
subscription running to the 9th of the following month. Two systems, two
answers, and the customer-facing one was wrong.

The fix keeps the plan on a cancellation request and downgrades only when
access ends:

```js
case 'subscription.canceled': {
  applied = 'cancel_pending';
  break;
}
case 'subscription.revoked': {
  store.updateAccount(account.id, { plan: 'free', status: 'active', period_start: null });
  applied = 'plan=free';
  break;
}
```

`uncanceled` already restored the account, so a customer who changes their mind
was always fine.

Note the downgrade target: free, not locked out. A lapsed customer who can
still make 500 calls a month keeps their integration alive and may come back.
One whose integration hard-fails rips it out.

## An alarm that cries wolf is worse than no alarm

The handler reports any money event it could not apply, loudly, with field
names only and no customer data, because the field names answer the question
"did the payload shape change?".

Then my own weekly report started flagging four of them. All four were a
different product's events: one organisation sells more than one thing, and
the provider delivers every product's events to every endpoint. Matching by
customer email found my account, and the handler then refused to guess which
plan an unrelated product mapped to, which was correct behaviour reported as a
failure.

An event naming a product that is not ours is now ignored, with the product id
logged so a genuine misconfiguration still shows up. A payload with **no**
product id at all stays loud, because that would mean the shape changed.

The distinction matters more than the code. An alarm that fires on normal
traffic trains you to ignore it, and the next one will be real.

## What to copy

1. **Key idempotency on the delivery id**, and return early.
2. **Pin your request version, and check your endpoint's payload version
   separately.**
3. **Treat "cancellation requested" and "access ended" as different events.**
   If your provider sends both, they mean different things.
4. **Downgrade to your free tier rather than locking the account**, so the
   integration survives.
5. **Make unapplied money events loud, and scoped.** Other products' events are
   not failures.
6. **Reconcile against the provider.** I found this because a weekly report
   compared my database to the dashboard and they disagreed.

The webhook handler is in
[`src/polar.js`](https://github.com/MAMubeenKhan/screenshotline/blob/main/src/polar.js),
and the regression tests for the cancellation path are in `test/billing.js`.
Both are in the public repo, along with the rest of the billing code.
