import ezdxf, math
doc=ezdxf.new('R2018',setup=True); msp=doc.modelspace()
doc.layers.add('치수',color=3); doc.layers.add('해치',color=4); doc.layers.add('숨김',color=1,linetype='DASHED')
inner=doc.blocks.new('INNER'); inner.add_circle((0,0),3); inner.add_text('안',height=1,dxfattribs={'insert':(0,0)})
outer=doc.blocks.new('OUTER'); outer.add_blockref('INNER',(5,0),dxfattribs={'rotation':30}); outer.add_lwpolyline([(0,0),(10,0),(10,5)],close=True)
outer.add_attdef('TAG1',(0,-2),dxfattribs={'height':1})
for k in range(400):
    x=(k%20)*60; y=(k//20)*60
    msp.add_line((x,y),(x+40,y+10),dxfattribs={'layer':'숨김','linetype':'DASHED'})
    msp.add_ellipse((x+20,y+30),major_axis=(10,3),ratio=0.4,start_param=0.3,end_param=5.5)
    msp.add_spline([(x,y+40),(x+10,y+50),(x+20,y+38),(x+30,y+52)])
    h=msp.add_hatch(color=5,dxfattribs={'layer':'해치'}); h.set_pattern_fill('ANSI31',scale=0.5); h.paths.add_polyline_path([(x+42,y),(x+55,y),(x+55,y+12),(x+42,y+12)],is_closed=True)
    d=msp.add_linear_dim(base=(x,y-5),p1=(x,y),p2=(x+40,y),dimstyle='EZDXF',dxfattribs={'layer':'치수'}); d.render()
    if k%4==0:
        d2=msp.add_radius_dim(center=(x+20,y+30),radius=5,angle=45,dimstyle='EZ_RADIUS'); d2.render()
    msp.add_mtext(f'여러 줄 {k}\\P둘째 줄',dxfattribs={'insert':(x,y+55),'char_height':1.5,'attachment_point':5})
    msp.add_text(f'T{k} 가나다',height=2,dxfattribs={'insert':(x+30,y+20),'rotation':15,'halign':1,'align_point':(x+30,y+20)})
    r=msp.add_blockref('OUTER',(x+45,y+40),dxfattribs={'xscale':1.5,'yscale':1.5,'rotation':k%360}); r.add_auto_attribs({'TAG1':f'값{k}'})
    msp.add_point((x+1,y+1)); msp.add_solid([(x+5,y+5),(x+8,y+5),(x+5,y+8)])
    msp.add_lwpolyline([(x,y+20,0,0,0.5),(x+10,y+20,0,0,-0.5),(x+20,y+20)],format='xyseb',dxfattribs={'const_width':0.3})
doc.saveas('mixed.dxf');print('ok')
