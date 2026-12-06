---
title: Merchant of record vs Stripe: what payments actually cost a solo founder
description: Merchant of record versus Stripe direct, measured against the compute it pays for. Polar's 5% plus 50c, why the fixed fee is the real argument against a cheap plan, and the trap of adding a metered price after your first customer.
date: 2026-12-22T13:00:00Z
---

I am a solo developer in India selling a developer API to customers mostly in
the US and the EU. Choosing between a merchant of record and Stripe direct is
not about checkout quality. It is about who is legally the seller, and what
that costs.

This post is the arithmetic behind
[Screenshotline](https://screenshotline.com/?ref=blog)'s pricing, including the
numbers I only understood after measuring the compute they pay for.

## Merchant of record, not payment processor

Stripe direct charges you a card fee and hands you the rest. It also hands you
the tax obligations: registering, collecting and filing sales tax, VAT and GST
in the jurisdictions you sell into. For a solo founder selling globally, that
is the part that stops you, not the card processing.

A merchant of record is the legal seller. They collect the money, handle the
tax, and pay you. I use Polar for that. It also confirmed support for India
payouts through Stripe Connect Express, which matters because standalone Stripe
Payments is invite-only here.

The cost in 2026: **5% + 50c**, plus **1.5% for non-US cards**, plus Stripe
payout fees. Roughly **8% effective** for my mix.

## The 50c is the interesting part

Percentages scale. Fixed fees do not, and the fixed fee is what decides your
cheapest plan:

| Plan | Price | 50c as a share |
|---|---|---|
| Hypothetical cheap tier | $5 | 15.5% |
| Starter | $17 | 2.9% |
| Scale | $259 | 0.2% |

A $5 plan hands 15.5% of its revenue to a fixed fee before the percentage even
applies. That is the real argument against a cheap tier, and it is more
convincing than any positioning argument. The answer for people who cannot
spend $17 a month is the free tier and the open-source repo, not a $5 plan that
mostly pays a processor.

## Payments cost more than compute, by a lot

Here is the comparison nobody makes, measured on the production box: one render
costs **9.44 slot-seconds** and **7.3 CPU-seconds**, which works out to a couple
of cents per thousand renders on a server that costs a few dollars a month.

Set that against a single subscription's fees and the processor costs more per
render than the compute does, by more than an order of magnitude.

Two things follow. Pricing a screenshot API by compute cost is pricing the
cheapest input. And moving a customer from monthly to annual billing saves more
than any optimisation to the renderer would.

## Overage priced below the plan rate

Starter is $17 for 2,000 renders, which is $8.50 per thousand. Its overage is
$7.90 per thousand. Growth is $7.90 included and $6.00 over. Scale is $5.18
included and $4.50 over.

Overage costs less than the plan rate, deliberately. The usual arrangement
punishes you for the month you got busy, which teaches customers to over-buy a
plan or to fear the API. Cheaper overage says the opposite: use it, and if the
pattern holds, move up a plan because it is cheaper still.

## The trap: metered prices do not attach retroactively

The expensive thing I learned in testing, before any real customer existed.

In Polar, a metered price added to a product **later does not attach to
existing subscriptions**. If you launch with a fixed price, take customers, and
add usage billing in month three, that first cohort is permanently unbillable
for overage unless they cancel and resubscribe.

So usage pricing has to exist in production before the first real customer,
even if nobody exceeds their plan for months. It reverses the instinct to ship
the simple thing and add metering when it matters.

## Two more things that cost me time

**Ingest succeeding does not mean attribution succeeded.** Polar accepts an
event for an `external_customer_id` that matches no customer, returns
`200 {"inserted":1}`, and auto-creates one. A bug in your account ids will look
like a perfectly healthy integration. Verify the units landed on the customer
and the meter, not that the POST returned 200.

**Refunds have a "Revoke Benefits" flag that defaults to false.** Refund
without it and the money goes back while the subscription stays active and the
customer keeps the plan. Fine for a test, expensive as a habit.

## What to copy

1. **Pick a merchant of record** if you are a solo founder selling across
   borders. You are buying tax compliance, not checkout.
2. **Do the fixed-fee arithmetic before you design the cheapest plan.**
3. **Compare the processor's cut to your actual infrastructure cost.** It may
   be your largest variable cost.
4. **Price overage below the plan rate**, so a busy month is not a punishment.
5. **Turn on usage billing before your first customer**, because metered prices
   do not attach backwards.
6. **Verify attribution, not just HTTP status**, on anything that reports
   usage.

Pricing is at
[screenshotline.com/pricing](https://screenshotline.com/pricing?ref=blog), the
free tier is 500 renders a month with no card, and the billing code is in the
[public repo](https://github.com/MAMubeenKhan/screenshotline) along with
everything else.
