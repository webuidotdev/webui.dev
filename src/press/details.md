---
title: Details
summary: A row that opens. Several with the same name take turns.
for: Hide what few people need
is: <details>
also: accordion, disclosure, collapse
platform: details name, ::details-content, interpolate-size
touch: Tap
cursor: Click
keyboard: Enter or Space
---

```html demo
<div class="stack" style="gap: 0.5rem; max-inline-size: 30rem">
  <details name="faq" open>
    <summary>Can I bring a bicycle?</summary>
    <p>Yes, it goes free. Come ten minutes earlier.</p>
  </details>
  <details name="faq">
    <summary>What if the sea is rough?</summary>
    <p>We move you to the next boat, or return the money.</p>
  </details>
  <details name="faq">
    <summary>Is there a night boat?</summary>
    <p>The last one leaves Naoshima at 20:25.</p>
  </details>
</div>
```

It is `<details>` and `<summary>`. The browser finds text in a closed one and opens it.
