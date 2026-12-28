/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception
 * The UI writes an immutable list of small rectangles and ASCII runs.
 * Only changed bounds get sent. The DMA callback never fetches a voice,
 * formats a string, allocates memory or follows a live UI pointer. */
enum { PAINT_ROWS = 16, PAINT_BANDS = FM1_SCREEN_HEIGHT / PAINT_ROWS };
_Static_assert(FM1_SCREEN_WIDTH * PAINT_ROWS <= FM1_SCREEN_DMA_PIXELS, "LCD band capacity");
static uint16_t paint_pixels[FM1_SCREEN_WIDTH * PAINT_ROWS];
static uint8_t paint_left[PAINT_BANDS], paint_right[PAINT_BANDS];
static unsigned paint_top, paint_next, paint_x, paint_end;
static uint32_t paint_priority;
static void paint_mark(unsigned x, unsigned y, unsigned w, unsigned h)
{
    for (unsigned b = y / PAINT_ROWS; b <= (y + h - 1) / PAINT_ROWS; ++b) {
        paint_priority |= 1U << b;
        if (x < paint_left[b]) paint_left[b] = (uint8_t)x;
        if (x + w > paint_right[b]) paint_right[b] = (uint8_t)(x + w);
    }
}
enum { UI_PRIMITIVES = 128, UI_TEXT = 512 };
struct primitive {
    uint8_t x, y, w, h;
    uint16_t fg, bg, offset;
};
struct display_list {
    struct primitive op[UI_PRIMITIVES];
    char pool[UI_TEXT];
    unsigned count, used;
};
static struct display_list lists[2], *scene = lists;
static unsigned invalid_list;
static void damage(const struct primitive *p) { paint_mark(p->x, p->y, p->w, p->h); }

static __attribute__((noinline)) void add_op(unsigned x, unsigned y, unsigned w,
        unsigned h, uint16_t fg, uint16_t bg, const char *s)
{
    if (!w || !h) return;
    if (x >= 240 || y >= 240 || w > 240 - x || h > 240 - y || scene->count >= UI_PRIMITIVES) {
        invalid_list = 1;
        return;
    }
    unsigned offset = UI_TEXT;
    if (s) {
        unsigned n = (unsigned)strlen(s) + 1U;
        if (n > UI_TEXT - scene->used) { invalid_list = 1; return; }
        offset = scene->used;
        memcpy(scene->pool + offset, s, n);
        scene->used += n;
    }
    struct primitive *cmd = &scene->op[scene->count++];
    cmd->x=x; cmd->y=y; cmd->w=w; cmd->h=h;
    cmd->fg=fg; cmd->bg=bg; cmd->offset=offset;
}
static __attribute__((noinline)) void paint_fill(unsigned x,unsigned y,unsigned w,unsigned h,uint16_t c)
{ add_op(x, y, w, h, c, 0, NULL); }
static __attribute__((noinline)) void text(unsigned x, unsigned y, const char *s,
        unsigned z, uint16_t ink, uint16_t paper)
{
    if (!s || !s[0] || !z) return;
    add_op(x, y, (unsigned)strlen(s) * 6U * z, 7U*z, ink, paper, s);
}
static __attribute__((noinline)) void center(unsigned x, unsigned y, const char *s,
        unsigned z, uint16_t ink, uint16_t paper)
{ text(x - (unsigned)strlen(s) * 3U*z, y, s, z, ink, paper); }
static __attribute__((noinline)) void right(unsigned x, unsigned y, const char *s, unsigned z, uint16_t ink)
{ text(x - (unsigned)strlen(s)*6U*z, y, s, z, ink, BACK); }
static __attribute__((noinline)) void dim_text(unsigned x, unsigned y, const char *s)
{
    text(x, y, s, 1, DIM, BACK);
}
static __attribute__((noinline)) void plain_text(unsigned x, unsigned y, const char *s)
{
    text(x, y, s, 1, TEXT, BACK);
}
static __attribute__((noinline)) void accent_text(unsigned x, unsigned y, const char *s)
{
    text(x, y, s, 1, ACCENT, BACK);
}
/* Share numeric painting across pages instead of expanding it at every call. */
static __attribute__((noinline)) void number(unsigned x, unsigned y, int value, unsigned digits, unsigned scale,
                   uint16_t foreground, uint16_t background)
{
    char out[12];
    decimal(out, value, digits);
    text(x, y, out, scale, foreground, background);
}
/* Common LCD styles avoid repeating native call arguments at each field. */
static __attribute__((noinline)) void small_number(unsigned x,unsigned y,int value,unsigned digits,uint16_t color)
{ number(x,y,value,digits,1,color,BACK); }
static __attribute__((noinline)) void color_text(unsigned x,unsigned y,const char *s,uint16_t color)
{ text(x,y,s,1,color,BACK); }
static void frame(unsigned x, unsigned y, unsigned w, unsigned h, uint16_t color)
{
    paint_fill(x, y, w, 1, color);
    paint_fill(x, y + h - 1, w, 1, color);
    paint_fill(x, y, 1, h, color);
    paint_fill(x + w - 1, y, 1, h, color);
}
static void line(int x, int y, int end_x, int end_y, uint16_t color)
{
    if (x>end_x) { int tmp=end_x; end_x=x; x=tmp; tmp=end_y; end_y=y; y=tmp; }
    unsigned n=scene->count;
    unsigned dy=y>end_y ? y-end_y : end_y-y;
    add_op(x, y<end_y?y:end_y, end_x-x+1, dy+1, color, y>end_y, NULL);
    if (scene->count>n && x!=end_x && dy) scene->op[n].offset=UI_TEXT+1;
}
static void commit_list(struct display_list *before)
{
    if (refresh) paint_mark(0,0,240,240);
    else for (unsigned i=0; i<scene->count || i<before->count; ++i) {
        const struct primitive *a = &scene->op[i], *b = &before->op[i];
        if (i < before->count && i < scene->count &&
            !memcmp(a,b,8) && ((a->offset>=UI_TEXT && b->offset==a->offset) ||
             (a->offset<UI_TEXT && b->offset<UI_TEXT &&
              !strcmp(scene->pool+a->offset,before->pool+b->offset)))) continue;
        if (i < before->count) damage(b);
        if (i < scene->count) damage(a);
    }
    refresh=0;
}
static __attribute__((noinline)) void raster_rect(unsigned x, unsigned y, unsigned w, unsigned h, uint16_t color)
{
    if (!w || !h || x >= FM1_SCREEN_WIDTH || y >= FM1_SCREEN_HEIGHT) return;
    if (w > FM1_SCREEN_WIDTH - x) w = FM1_SCREEN_WIDTH - x;
    if (h > FM1_SCREEN_HEIGHT - y) h = FM1_SCREEN_HEIGHT - y;
    if (x >= paint_end || x + w <= paint_x) return;
    unsigned right = x + w < paint_end ? x + w : paint_end;
    if (x < paint_x) x = paint_x;
    unsigned first = y < paint_top ? paint_top : y;
    unsigned end = y + h < paint_top + PAINT_ROWS ? y + h : paint_top + PAINT_ROWS;
    for (unsigned row = first; row < end; ++row)
        for (unsigned col = x; col < right; ++col)
            paint_pixels[(row - paint_top) * (paint_end - paint_x) + col - paint_x] = color;
}
static void raster_text(unsigned x, unsigned y, const char *s, unsigned scale, uint16_t color,
                 uint16_t background)
{
    /* A 3-character accidental fits in a cell with 7 ink columns and
     * one column of air. All other glyphs use integer magnification. */
    unsigned narrow = !scale, w=narrow?8U:6U*scale, h=narrow?12U:7U*scale;
    if (!s || scale > 4 || x >= FM1_SCREEN_WIDTH ||
        y >= FM1_SCREEN_HEIGHT || h > FM1_SCREEN_HEIGHT - y) return;
    if ((y >= paint_top + PAINT_ROWS || y + h <= paint_top)) return;
    for (; *s && x + w <= FM1_SCREEN_WIDTH; ++s, x += w) {
        if (x >= paint_end) break;
        if (x + w <= paint_x) continue;
        unsigned c = (unsigned char)*s;
        if (c < 32 || c > 126) c = 32;
        if (c >= 'a') c -= c <= 'z' ? 32U : 26U;
        const uint8_t *shape = font[c - 32U];
        unsigned first_row = y < paint_top ? paint_top : y;
        unsigned end_row = y + h < paint_top + PAINT_ROWS ? y + h : paint_top + PAINT_ROWS;
        unsigned first_col = x < paint_x ? paint_x : x;
        unsigned end_col = x + w < paint_end ? x + w : paint_end;
        unsigned stride = paint_end - paint_x;
        for (unsigned row = first_row; row < end_row; ++row) {
            unsigned mask = 1U << (narrow ? ((row-y)*7U+3U)/12U : (row-y)/scale);
            uint16_t *pixel = paint_pixels + (row - paint_top) * stride + first_col - paint_x;
            for (unsigned col = first_col; col < end_col; ++col) {
                unsigned column = narrow ? ((col-x)*5U+3U)/7U : (col - x) / scale;
                *pixel++ = column < 5U && (shape[column] & mask) ? color : background;
            }
        }
    }
}
static void stroke(const struct primitive *p)
{
    int x=p->x, end_x=x+p->w-1, y=p->y+(p->bg?p->h-1:0), end_y=p->y+(p->bg?0:p->h-1);
    int dx = end_x > x ? end_x - x : x - end_x, dy = end_y > y ? y - end_y : end_y - y;
    int sx = x < end_x ? 1 : -1, sy = y < end_y ? 1 : -1, error = dx + dy;
    for (;;) {
        raster_rect((unsigned)x, (unsigned)y, 1, 1, p->fg);
        if (x == end_x && y == end_y)
            break;
        int twice = 2 * error;
        if (twice >= dy) {
            error += dy;
            x += sx;
        }
        if (twice <= dx) {
            error += dx;
            y += sy;
        }
    }
}
/* One immutable command paints each step's paper, number and velocity.
 * Three by five digits keep the address out of the way of the music.
 * Payload after the two special offsets is [velocity:7][step:6]. */
static void step_paper(unsigned x, unsigned y, unsigned step, unsigned velocity,
                       uint16_t ink, uint16_t bg)
{
    unsigned n=scene->count;
    add_op(x,y,25,34,ink,bg,NULL);
    if (scene->count!=n) scene->op[n].offset=UI_TEXT+2U+step+64U*(velocity & 127U);
}
static void raster_step(const struct primitive *p)
{
    static const uint16_t digits[10]={
        075557, 026227, 071747, 071717, 055711, 074717, 074757, 071111, 075757, 075717
    };
    unsigned bits=p->offset-UI_TEXT-2U, vel=bits>>6, n=1+(bits&63U);
    raster_rect(p->x,p->y,25,34,p->bg);
    unsigned x=p->x+3U, y=p->y+3U;
    for (unsigned j=n<10; j<2; ++j,x+=4U) {
        unsigned mask=digits[j?n%10:n/10];
        for (unsigned row=0; row<5; ++row)
            for (unsigned col=0; col<3; ++col)
                if (mask & (1U<<(14U-3U*row-col)))
                    raster_rect(x+col,y+row,1,1,p->fg);
    }
    if (vel) raster_rect(p->x+3,p->y+29,1+vel*18U/127U,2,p->fg);
}
static void compose(void)
{
    raster_rect(paint_x, paint_top, paint_end - paint_x, PAINT_ROWS, BACK);
    for (unsigned i=0; i<scene->count; ++i) {
        const struct primitive *p = &scene->op[i];
        if (p->y >= paint_top+PAINT_ROWS || p->y+p->h <= paint_top ||
            p->x >= paint_end || p->x+p->w <= paint_x) continue;
        if (p->offset == UI_TEXT) raster_rect(p->x,p->y,p->w,p->h,p->fg);
        else if (p->offset==UI_TEXT+1U) stroke(p);
        else if (p->offset>UI_TEXT) raster_step(p);
        else raster_text(p->x,p->y,scene->pool+p->offset,p->h==12?0:p->h/7,p->fg,p->bg);
    }
}
static void paint_flush(void)
{
    uint32_t started = fm1_millis();
    for (unsigned visited = 0; visited < PAINT_BANDS; ++visited) {
        int pending = fm1_screen_pending();
        if (pending) {
            if (pending < 0) refresh = 1;
            break;
        }
        unsigned band = paint_next;
        /* Fresh knob/key feedback goes ahead of the rest of a page repaint.
         * Rotate within that set so continuous motion cannot starve its text. */
        if (paint_priority)
            for (unsigned i = 0; i < PAINT_BANDS; ++i) {
                unsigned candidate = (paint_next + i) % PAINT_BANDS;
                if (paint_priority & (1U << candidate)) { band = candidate; break; }
            }
        paint_next = (band + 1U) % PAINT_BANDS;
        unsigned left = paint_left[band], width = paint_right[band] - left;
        if (left >= paint_right[band]) continue;
        paint_top = band * PAINT_ROWS;
        paint_x = left;
        paint_end = left + width;
        compose();
        /* Rasterize directly into the tightly packed DMA rectangle. */
        if (fm1_screen_submit(left, paint_top, width, PAINT_ROWS,
                            paint_pixels, width * PAINT_ROWS)) {
            refresh = 1; /* Retry the whole page after a transport error. */
            break;
        }
        paint_left[band] = FM1_SCREEN_WIDTH;
        paint_right[band] = 0;
        paint_priority &= ~(1U << band);
        /* The DMA borrows paint_pixels. The next iteration/poll must observe
         * completion before composing another band into that same buffer. */
        if (fm1_millis() - started >= 4U) break;
    }
}
