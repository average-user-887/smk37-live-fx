# RC4 Pro RGB driver

## Why change the timing?

On one RC3 Pro, four slow diagnostic passes matched 64 positions and 320 color responses. In normal Split Rows mode, edge lights changed without any player input. The apparent position of some accents also changed. The chase and the performance loop shared a strip, but they presented different color data and update rates. Passing a slow chase did not clear the driver.

The same class of color errors appears in [M-VAVE OPEN issue 7](https://github.com/m-vave/smk37_open/issues/7). Two independent approaches lengthen the low interval at the start of the strip transfer. [Snoop37 on Pro](https://github.com/genkigenki/Snoop37/commit/b1ea5b7dac60b5ceabc252ead5f9ea50b12e96ee) uses 250 bytes. [Hindsight PR 11](https://github.com/gabeduke/smk37-hindsight/pull/11) uses 256 and reports a test on Elite. RC4 uses 256 on the Pro. These are engineering references. This Pro still needs its own optical test.

The LCD and pad chain share SPI1. OPEN deselects the LCD, changes the peripheral route, transmits the strip data and restores the LCD settings. A transient at the changeover could be interpreted as a data bit if the following low interval is too short to reset the receivers. In a GRB stream, a displaced final blue bit can appear in the green channel of an adjacent LED. This is a working explanation. A scope or logic analyzer at the first pad would be needed to establish pin timing and the presence of that edge.

## What changes on the wire

| At the nominal 6.67 MHz SPI clock | RC3 | RC4 |
| --- | ---: | ---: |
| Low prefix | 36 bytes | 256 bytes |
| Estimated reset duration | 43 µs | 307 µs |
| GRB data, one SPI byte per LED bit | 384 bytes | 384 bytes |
| DMA buffer | 420 bytes | 640 bytes |
| Estimated full burst | 504 µs | 768 µs |

The extra 220 bytes apply to the static buffer. The longer transfer costs about 264 µs each time a frame is sent, assuming that clock. The clock, LED revision, current draw and timing on a particular keyboard are unmeasured. As a reference, [Worldsemi's WS2812B V6 data sheet, page 3](https://www.world-semi.com/downloads/datasheets/en/ws2812b-v6-1.0.pdf) specifies a reset low above 280 µs for that part. The [JieLi SPI documentation](https://doc.zh-jieli.com/AC79/zh-cn/release_v1.2.0/module_example/peripherals/spi_master.html) describes alternate SPI port groups. Neither document identifies the installed pad part.

The [adapter patch](../adapter/guard-rgb.patch) retains OPEN's route, divider, nibble patterns, pending-screen check, retry after timeout, four-byte alignment and logical-to-wire map. Only **BIT SHIFT** in AUTO requests periodic retransmission of an otherwise unchanged pattern, at approximately 32 ms intervals when the LCD permits. HOLD, D1, normal playing and ordinary idle colors keep the existing change-driven behavior. A diagnostic row transition can send an additional frame.

## Why these four blue patterns?

Number the knob row 01–08 and the key row 09–16, starting at the LCD end. The serial order is **01, 09 through 16, 08 down to 02**. The first LED of each new row is a useful place to look for crossover. Each panel holds for 2.048 s.

| LCD | 01–08 RGB | 09–16 RGB | Look for |
| --- | --- | --- | --- |
| TOP 14 | 0, 0, 14 | 0, 0, 0 | Light on any lower pad |
| TOP 15 | 0, 0, 15 | 0, 0, 0 | A new green response at 09 |
| LOW 14 | 0, 0, 0 | 0, 0, 14 | Light on any upper pad |
| LOW 15 | 0, 0, 0 | 0, 0, 15 | A new green response at 08 |

Only the least significant blue bit changes within a row. A camera distinguishes rows and unexpected hues. It cannot reliably resolve the numerical difference between 14 and 15. The [optical test](pad-diagnostics.md#full-auto) infers those labels from time, checks both row transitions twice and omits the first and last 300 ms of each window. Its review flag can also mean light spill, poor framing or a color cast.

## Keep the animation as a control

The [RC3 lighting math](../src/live_pad_lights.h) is unchanged. The logical 0–255 breath is scaled to 0–15 for idle output. Integer rounding holds a row at RGB zero for 695 ms per 4.8 s cycle. In Split Rows the opposite row remains lit. Together deliberately runs both rows in phase. A whole row reaching black on schedule is different from a single pad jumping rows, turning green or flashing out of sequence. Retaining the curve makes the RC3 comparison meaningful.

## Offline evidence and next measurement

The [driver harness](../adapter/tests/test_rgb.c) compiles the prepared driver functions with register doubles. It checks all 256 prefix bytes, decodes all 16 GRB slots in wire order, exercises every channel byte, 16,384 partial updates, all 38,400 milliseconds of the split cycle, LCD deferral, timeout recovery, wrap and parity retransmission. The [USB harness](../tools/test-rc4.cjs) uses the application WASM dispatcher. The [browser test](../pc/tests/rc4-auto.test.cjs) renders one simulated Pro into a generated camera source. It checks a clean run and a deliberately green 09 in the dark row. No photograph, private capture or device identifier is required.

For physical acceptance, run the full sequence with an unchanged camera pose. Inspect the dark reference, hue warnings, any repeated cross-row matches and the track overlay before considering the fault resolved. Separately test physical velocity, KNOB BANK timing, audio under load, USB and BLE. If crossover persists, preserve the numeric report and compare SPI at the route change before changing pad indices or colors.
