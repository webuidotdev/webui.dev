---
title: File
summary: A place to drop a file on. It is a file input as large as its label.
for: Hand over a file
is: <label class="drop">
also: file upload, dropzone
platform: input type="file"
touch: Tap to choose
cursor: Drop a file, or click to choose
keyboard: Space to choose
---

```html demo
<label class="drop" style="max-inline-size: 24rem">Drop a passport photo here, or press to choose
  <input type="file" accept="image/*">
</label>
```

The browser takes the dropped files itself, so there is no script. The form sends them, `accept` and `multiple` work as always, and a `change` event says that there is a file.
