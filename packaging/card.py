# SPDX-License-Identifier: MIT
"""Build the one-page Pro reference with ReportLab and verify it with pypdf."""
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.pdfbase.pdfmetrics import stringWidth
from pypdf import PdfReader
from pathlib import Path
import io, sys
if len(sys.argv) != 2:
    raise SystemExit("Usage: python packaging/card.py new-file.pdf")
target=Path(sys.argv[1])
if target.suffix.lower() != '.pdf' or target.exists():
    raise SystemExit("Choose a new PDF path")
target.parent.mkdir(exist_ok=True,parents=True)
guide = Path(__file__).resolve().parents[1] / 'docs/images/guide.png'
W,H=A4
buf=io.BytesIO()
c=Canvas(buf,pagesize=A4,invariant=1,pageCompression=1)
c.setTitle("Live FX RC5 | SMK-37 Pro player’s card")
c.setSubject("Performance shortcuts, 808 pad layout and on-device help")
c.setAuthor('Live FX Firmware')
c.setCreator("Live FX")
ink='#15282B';muted='#465B60';teal='#00695F';purple='#514895';line='#C9D8D6';white='#FFFFFF'
R='Helvetica';B='Helvetica-Bold';M='Courier-Bold'
L=32; X=W-L; span=X-L; col=(span-24)/2
def fill(k):c.setFillColor(colors.HexColor(k))
def box(x,t,w,h,clr,rad=0):
    fill(clr);c.roundRect(x,H-t-h,w,h,rad,fill=1,stroke=0)
def label(x,t,s,size=10,font=R,clr=ink,lim=None,right=False):
    a=stringWidth(s,font,size)
    assert a<=(lim or (x-L if right else X-x))+.05,(s,round(a,2),lim or X-x)
    fill(clr);c.setFont(font,size)
    (c.drawRightString if right else c.drawString)(x,H-t,s)
def rule(t):box(L,t,span,.65,line)
def block(x,t,head,desc):
    label(x,t,head,10.6,B,teal,col)
    words=desc.split();lines=[];current=''
    for word in words:
        new=(current+' '+word).strip()
        if stringWidth(new,R,9.85)>col:lines.append(current);current=word
        else:current=new
    lines.append(current)
    assert len(lines)<=2,(head,lines)
    for i,ln in enumerate(lines):label(x,t+13.4+i*12.2,ln,9.85,R,ink,col)
box(0,0,W,5,teal)
label(L,30,'SMK-37 PRO    /    PLAYER’S CARD',9.4,B,teal)
label(X,30,'RC5   /   495fbac4',10,M,muted,right=True)
label(L,63,'Live FX',32,B,ink)
label(L+125,60,'Start at low volume. Play A01 on PATCH SELECT.',11.3,R,muted)
rule(76)
label(L,99,'Leave the guide open',16,B)
label(L,117,'With PATCH ON and steps off, hold KNOB BANK, tap the left arrow and let go of both.',11)
label(L,132,'Right arrow turns the page. Left arrow exits. Hold KNOB BANK alone for quick help and track colors.',10.6)
c.drawImage(str(guide),L,H-145-span/3,width=span,height=span/3,mask='auto')
label(L,336,'RC5 simulator screens. SEMI starts at 00. This example shows a two-semitone shift down.',9,R,muted)
rule(348)
def half(x,title,entries):
    label(x,372,title,15,B)
    for i,(k,d) in enumerate(entries):block(x,394+i*43,k,d)
half(L,'Play and shape',[
('PATCH   /   K1-4','Tap PATCH to return from PRESETS or STEPS, or toggle it on the playing screen. K1-4 browse banks A-D.'),
('K5-8   /   Patch controls','Algorithm, feedback, mono/poly and track level. The display shows the actual bindings.'),
('F1-4   /   Cutoff, drive, reverb, delay','Meet or cross a value to pick up a slider. F1 at maximum and F2 at zero are neutral. F3 and F4 are track sends.'),
('FADER BANK   /   FX or USB DAW','Tap on PATCH to use CC20-23 on the track channel. Move the faders. Tap again to return to FX.'),
('KNOB BANK + OCTAVE - or +','Shift new pitched key strikes by up to 12 semitones. Hold KNOB BANK and both OCTAVE buttons to reset.')])
half(L+col+24,'Bind and navigate',[
('KNOB BANK + turn K5-8','Assign the matching fader. Also hold FADER BANK to bind a knob. Use K1-4 on PARA Quick or track FX.'),
('KNOB BANK + pad','Upper pads select tracks. Lower pads toggle mute. Release KNOB BANK to play the pads again.'),
('GLOBE, then K6   /   Pad colors','Split Rows, Together, Rainbow Glow or D1 Shimmer. Exit MIX with GLOBE and return to PATCH.'),
('KNOB BANK + PATCH, SEQ or NOTE REPEAT','Choose a source, edit track MIDI or toggle steps. CHORD opens the envelope. Add KNOB BANK for LFO.'),
('Left arrow + SEQ PLAY   /   Panic','Press together to stop a stuck note. Restarting clears manual bindings and the live semitone offset.')])
rule(607)
label(L,632,'808 pad map',16,B)
label(X,631,'POSITION   /   MIDI NUMBER',9,B,muted,right=True)
label(L,649,'Start at the LCD end of each row. Pads 01-08 are by the knobs. Pads 09-16 are by the keys.',10.5)
kit=['Kick','Snare','Low tom','Mid tom','High tom','Rim','Clap','Bell','Cymbal','Open hat','Closed hat','Kick 2','Snare 2','Low tom 2','Cymbal 2','Closed 2']
notes=[36,38,41,45,48,37,39,56,49,46,42,35,40,43,51,44]
ww=(span-7*4)/8
for i,(k,n) in enumerate(zip(kit,notes)):
    x=L+(ww+4)*(i%8);t=661+i//8*45;clr=teal if i<8 else purple
    box(x,t,ww,41,'#E3F5F0' if i<8 else '#EEEFFA',3);box(x,t,ww,2,clr)
    label(x+5,t+16,'%02d'%(i+1),10.7,B,clr,ww-9)
    label(x+ww-5,t+16,str(n),9.2,M,muted,ww-9,right=True)
    label(x+5,t+33,k,9.15,B,ink,ww-9)
label(L,768,'Pads 12-16 share the sounds of 01, 02, 03, 09 and 11. The sequencer uses the underlying drum lanes.',10.25)
label(L,783,'The LCD shows the last pad, MIDI number and velocity below held notes and chords. C/E means C over E.',10.25)
rule(797)
label(L,816,'OPEN LIVE   /   DEFAULT BINDINGS',8.4,B,teal)
label(X,816,'github.com/average-user-887/smk37-live-fx',9,R,muted,right=True)
c.linkURL('https://github.com/average-user-887/smk37-live-fx/releases/tag/v0.1.0-rc.5',(X-186,H-820,X,H-804),relative=0,thickness=0)
c.showPage();c.save()
data=buf.getvalue();reader=PdfReader(io.BytesIO(data))
assert len(reader.pages)==1
content=reader.pages[0].extract_text()
assert all(k in content for k in ['KNOB BANK','RC5','SEMI','OCTAVE','FADER BANK','SEQ PLAY','MIDI NUMBER'])
assert not any(k in data for k in [b'Users\\',b'Users/',b'/JavaScript',b'/Launch'])
with target.open('xb') as f:
    f.write(data)
print('Verified one A4 page',len(data),'bytes')
