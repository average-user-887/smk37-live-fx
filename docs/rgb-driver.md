# SMK-37 Pro RGB driver · RC5

## Why change the timing?

On one RC3 Pro, four slow diagnostic passes matched 64 positions and 320 color responses. In normal Split Rows mode, edge lights changed without any player input. The apparent position of some accents also changed. The chase and the performance loop shared a strip, but they presented different color data and update rates. Passing a slow chase did not clear the driver.

The same class of color errors appears in [M-VAVE OPEN issue 7](https://github.com/m-vave/smk37_open/issues/7). Two independent approaches lengthen the low interval at the start of the strip transfer. [Snoop37 on Pro](https://github.com/genkigenki/Snoop37/commit/b1ea5b7dac60b5ceabc252ead5f9ea50b12e96ee) uses 250 bytes. [Hindsight PR 11](https://github.com/gabeduke/smk37-hindsight/pull/11) uses 256 and reports a test on Elite. RC4 introduced 256 on the Pro. RC5 keeps the same timing. The player confirmed the RC4 pad response and two KNOB BANK holds on a physical Pro.

The LCD and pad chain share SPI1. OPEN deselects the LCD, changes the peripheral route, transmits the strip data and restores the LCD settings. A transient at the changeover could be interpreted as a data bit if the following low interval is too short to reset the receivers. In a GRB stream, a displaced final blue bit can appear in the green channel of an adjacent LED. This is a working explanation. A scope or logic analyzer at the first pad would be needed to establish pin timing and the presence of that edge.

## What changes on the wire

| At the nominal 6.67 MHz SPI clock | RC3 | RC4 and RC5 |
| --- | ---: | ---: |
| Low prefix | 36 bytes | 256 bytes |
| Estimated reset duration | 43 µs | 307 µs |
| GRB data, one SPI byte per LED bit | 384 bytes | 384 bytes |
| DMA buffer | 420 bytes | 640 bytes |
| Estimated full burst | 504 µs | 768 µs |

The extra 220 bytes apply to the static buffer. The longer transfer costs about 264 µs each time a frame is sent, assuming that clock. The clock, LED revision, current draw and timing on a particular keyboard are unmeasured. As a reference, [Worldsemi's WS2812B V6 data sheet, page 3](https://www.world-semi.com/downloads/datasheets/en/ws2812b-v6-1.0.pdf) specifies a reset low above 280 µs for that part. The [JieLi SPI documentation](https://doc.zh-jieli.com/AC79/zh-cn/release_v1.2.0/module_example/peripherals/spi_master.html) describes alternate SPI port groups. Neither document identifies the installed pad part.

The [adapter](../adapter/page-faders.patch) retains OPEN’s SPI divider, route, pending-screen check, alignment, timeout handling and logical-to-wire map. The serial order is 01, 09 through 16, then 08 down to 02. RC5 removes the test-only periodic resend. During play the color data is sent when it changes.

## Lighting during play

The [animation](../src/live_pad_lights.h) scales a logical 0–255 breath to a maximum idle component of 15. Each row spends about 695 ms at black during a 4.8 s cycle. In Split Rows the other row remains lit. Together puts both rows in phase. Rainbow Glow and D1 Shimmer keep steady idle hues. See [lighting controls](play.md#play-all-16-pads).

The [driver harness](../adapter/tests/test_rgb.c) checks reset bytes, payload order, partial updates, LCD deferral, timeout recovery and wrap with register doubles. The [saved layout test](../tools/test-rc3.cjs) exercises the virtual panel. Neither test measures the electrical waveform. The [archived RC4 diagnostics](https://github.com/average-user-887/smk37-live-fx/blob/v0.1.0-rc.4/docs/pad-diagnostics.md) describe the earlier camera tests. Their USB control has been retired in RC5.
