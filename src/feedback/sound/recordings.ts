/*!
Recordings from Button Sounds, https://github.com/joshwcomeau/button-sounds
press: uhk-soft, on: guitar-toggle-on, off: guitar-toggle-off, tick: hi75-knob, error: low-thumps

MIT License

Copyright (c) 2026-present Josh Comeau

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
*/
import error from './error.mp3'
import off from './off.mp3'
import on from './on.mp3'
import press from './press.mp3'
import tick from './tick.mp3'

/** The sounds a page has without choosing any, as base64. A script of their own, loaded with the first sound. */
export default { press, on, off, tick, error } as Record<string, string>
