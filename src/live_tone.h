/* SPDX-License-Identifier: MIT
 * Stereo signed Q23 synth bus, 44.1 kHz. Only the audio callback owns
 * filter history. Independently updated controls are sampled once per block.
 */
#ifndef SMK37_LIVE_TONE_H
#define SMK37_LIVE_TONE_H

#include <stdint.h>

/* OPEN uses C11 atomics on a threaded host. On the board, each independent
 * byte is one native load/store between the control task and audio ISR.
 * The pair is not a transaction. No other state travels with these bytes. */
#if defined(FM1_HOST_TEST) && defined(__STDC_VERSION__) && __STDC_VERSION__ >= 201112L
typedef _Atomic(uint8_t) live_tone_byte;
#else
typedef volatile uint8_t live_tone_byte;
#endif
typedef struct { live_tone_byte cutoff, drive; } live_tone_controls;
#define LIVE_TONE_CONTROLS_INIT {127, 0}
extern live_tone_controls live_tone;

typedef struct {
    int32_t history[2];
    unsigned cutoff, drive;
} live_tone_state;
#define LIVE_TONE_INIT {{0, 0}, 127, 0}

/* Keep the whole signal path in the caller's SRAM audio section. */
#if defined(__GNUC__) || defined(__clang__)
#define LIVE_TONE_INLINE static inline __attribute__((always_inline))
#else
#define LIVE_TONE_INLINE static inline
#endif

LIVE_TONE_INLINE void live_tone_reset(live_tone_state *s)
{
    s->history[0] = s->history[1] = 0;
    s->cutoff = 127;
    s->drive = 0;
}

LIVE_TONE_INLINE int32_t live_tone_bound(int32_t x)
{
    return x > 8388607 ? 8388607 : x < -8388608 ? -8388608 : x;
}

/* Parallel soft clip. The wet branch uses 1..4.97x input gain, then the
 * continuous knee 1 - (1 - |x|)^2 up to full scale. Split the Q23 square
 * into high/low parts to stay in 32 bits with at most one LSB error. */
LIVE_TONE_INLINE int32_t live_tone_shape(int32_t x, unsigned drive)
{
    const unsigned magnitude = (unsigned)(x < 0 ? -x : x);
    const unsigned level = (magnitude * (32u + drive)) >> 5;
    const unsigned gap = level >= 8388608u ? 0u : 8388608u - level;
    const unsigned hi = gap >> 8;
    const unsigned square = (hi * hi + ((hi * (gap & 255u)) >> 7)) >> 7;
    const unsigned shaped = square ? 8388608u - square : 8388607u;
    const unsigned wet = drive + (drive >> 6);
    const int32_t mixed = (int32_t)((magnitude * (128u - wet) + shaped * wet + 64u) >> 7);
    return x < 0 ? -mixed : mixed;
}

LIVE_TONE_INLINE unsigned live_tone_step(unsigned current, unsigned target)
{
    return current < target ? current + 1u : current > target ? current - 1u : current;
}

/* Interleaved LR, length in stereo frames. No allocation, math library,
 * external calls, I/O or shared reads in the sample loop. */
LIVE_TONE_INLINE void live_tone_process(live_tone_state *s, int32_t *pcm, unsigned frames,
                                        unsigned cutoff, unsigned drive)
{
    if (!frames) return;
    if (cutoff > 127) cutoff = 127;
    if (drive > 127) drive = 127;
    if (cutoff == 127 && !drive && s->cutoff == 127 && !s->drive) {
        /* Bit-exact bypass. Follow the input to avoid stale filter history. */
        s->history[0] = live_tone_bound(pcm[2u * frames - 2u]);
        s->history[1] = live_tone_bound(pcm[2u * frames - 1u]);
        return;
    }
    /* One control step per eight frames, about 23 ms for a full sweep. */
    while (frames) {
        const unsigned n = frames > 8u ? 8u : frames;
        s->cutoff = live_tone_step(s->cutoff, cutoff);
        s->drive = live_tone_step(s->drive, drive);
        const int32_t alpha = 1 + (int32_t)((s->cutoff * s->cutoff + 127u) >> 7);
        for (unsigned i = 0; i < 2u * n; ++i) {
            const int32_t x = live_tone_bound(pcm[i]);
            const int32_t old = s->history[i & 1u];
            /* |x - old| <= 2^24 - 1 and alpha <= 128. Rounding toward
             * the target avoids a stuck DC residue even at minimum cutoff. */
            const int32_t d = (x - old) * alpha;
            const int32_t y = old + (d + (d < 0 ? -127 : 127)) / 128;
            s->history[i & 1u] = y;
            pcm[i] = s->drive ? live_tone_shape(y, s->drive) : y;
        }
        pcm += 2u * n;
        frames -= n;
    }
}

#undef LIVE_TONE_INLINE
#endif
