import ezdxf, math, random, sys
N=int(sys.argv[1]); random.seed(1)
doc=ezdxf.new('R2018'); msp=doc.modelspace()
for i in range(8): doc.layers.add(f'L{i}', color=i+1)
for b in range(3):
    blk=doc.blocks.new(f'B{b}'); blk.add_circle((0,0),5+b); blk.add_line((-5,0),(5,0)); blk.add_line((0,-5),(0,5))
cols=int(math.sqrt(N))+1
for k in range(N):
    x=(k%cols)*120.0; y=(k//cols)*120.0; L=f'L{k%8}'
    for j in range(6): msp.add_line((x+j*10,y),(x+j*10+8,y+50),dxfattribs={'layer':L})
    msp.add_lwpolyline([(x,y+60,0,0,0.4),(x+40,y+60,0,0,0),(x+40,y+90,0,0,0)],format='xyseb',dxfattribs={'layer':L})
    msp.add_lwpolyline([(x+50,y+60),(x+90,y+60),(x+90,y+90),(x+50,y+90)],close=True,dxfattribs={'layer':L})
    msp.add_circle((x+100,y+20),8,dxfattribs={'layer':L}); msp.add_circle((x+100,y+20),4,dxfattribs={'layer':L})
    msp.add_arc((x+100,y+70),10,0,135,dxfattribs={'layer':L}); msp.add_arc((x+100,y+70),6,45,270,dxfattribs={'layer':L})
    msp.add_text(f'부품 {k}',height=3,dxfattribs={'layer':L,'insert':(x,y+100)})
    if k%5==0: msp.add_mtext(f'메모 {k}\\P두번째 줄',dxfattribs={'layer':L,'insert':(x+50,y+110),'char_height':2.5})
    msp.add_blockref(f'B{k%3}',(x+110,y+100),dxfattribs={'layer':L,'rotation':(k*7)%360,'xscale':1+(k%3)*0.5,'yscale':1+(k%3)*0.5})
doc.saveas(f'test_{N}.dxf'); print('ok')
