// Fixed-layout proofs share the exact same JPEGs. Editable and searchable originals stay separate.
import {zipSync,strToU8} from './archive.js';
import {forms} from './forms.mjs';
function pdf(images){
 const bytes=[],offsets=[0];let size=0;
 function add(s){const data=typeof s==='string'?strToU8(s):s;bytes.push(data);size+=data.length}
 function obj(id,body,data){
  offsets[id]=size;add(id+' 0 obj\n'+body);
  if(data){add('\nstream\n');add(data);add('\nendstream')}
  add('\nendobj\n');
 }
 add('%PDF-1.4\n');
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
 obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
 images.forEach((image,i)=>{
  const id=3+i*3;
  obj(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>');
  obj(id+1,'<< /Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Width 1190 /Height 1684 /Filter /DCTDecode /Length '+image.length+' >>',image);
  const draw='q 595 0 0 842 0 0 cm /Im Do Q';
  obj(id+2,'<< /Length '+draw.length+' >>',draw);
 });
 const start=size;
 add('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
 offsets.slice(1).forEach(n=>add(String(n).padStart(10,'0')+' 00000 n \n'));
 add('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 const out=new Uint8Array(size);let pos=0;for(const b of bytes){out.set(b,pos);pos+=b.length}return out;
}
function word(images){
 const ns='http://schemas.openxmlformats.org/', rel=ns+'officeDocument/2006/relationships';
 const relations=(list)=>strToU8('<Relationships xmlns="'+ns+'package/2006/relationships">'+list.map(([type,target],i)=>'<Relationship Id="r'+i+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>');
 const files={'[Content_Types].xml':strToU8('<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
 '_rels/.rels':relations([['officeDocument','word/document.xml']]),
 'word/_rels/document.xml.rels':relations(images.map((_,i)=>['image','media/'+i+'.jpg']))};
 const pic=ns+'drawingml/2006/picture',dim='cx="7440000" cy="10528538"';
 let doc='<w:document xmlns:w="'+ns+'wordprocessingml/2006/main" xmlns:r="'+rel+'" xmlns:wp="'+ns+'drawingml/2006/wordprocessingDrawing" xmlns:a="'+ns+'drawingml/2006/main" xmlns:pic="'+pic+'"><w:body>';
 images.forEach((image,i)=>{
  files['word/media/'+i+'.jpg']=image;
  doc+='<w:p><w:pPr>'+(i?'<w:pageBreakBefore/>':'')+'<w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent '+dim+'/><wp:docPr id="'+(i+1)+'" name="Page '+(i+1)+'"/><a:graphic><a:graphicData uri="'+pic+'"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+i+'" name="Proof"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="r'+i+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext '+dim+'/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
 });
 files['word/document.xml']=strToU8(doc+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="0" w:bottom="0" w:left="0" w:right="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>');
 return zipSync(files);
}
export async function proof(x,lang){
 const b=x.brand,images=[],pages=[],logistics=['DELIVERY','RETURN'].includes(x.kind);
 const de=lang==='de',label=(a,c)=>de?a:c;
 let logo;
 if(b.logo){logo=new Image();logo.src=b.logo;await logo.decode()}
 const money=n=>(n/100).toFixed(2)+' '+x.currency;
 for(let start=0;start<x.items.length;start+=10){
  const c=document.createElement('canvas');c.width=1190;c.height=1684;
  const g=c.getContext('2d'),m=Math.round(b.margin*3.5),w=c.width-m*2;
  const box=(y,h,color)=>{g.fillStyle=color;g.fillRect(m,y,w,h)};
  function text(s,y,offset=0,width=w,color='#192d39',size=Math.min(32,b.size*2.15),bold=false,right=false){
   g.font=(bold?'bold ':'')+size+'px '+b.font;g.fillStyle=color;g.textAlign=right?'right':'left';g.fillText(s,m+offset,y,width);
  }
  g.fillStyle='white';g.fillRect(0,0,c.width,c.height);box(m,10,b.primary);
  text(b.header,m+68,0,w-240,b.primary,32,true);
  if(logo){const r=Math.min(210/logo.width,80/logo.height);g.drawImage(logo,m+w-logo.width*r,m+20,logo.width*r,logo.height*r)}
  text(forms[x.kind][0].split('|')[de?0:1],m+155,0,w*.64,b.primary,50,true);
  text(x.number,m+155,w,w*.34,b.accent,31,true,true);
  text(x.seller+' → '+x.buyer,m+218);text(x.address,m+262);
  text(x.issued+'   /   '+x.reference+'   /   '+x.due,m+312,0,w,b.accent);
  box(m+360,58,b.primary);
  function row(name,q,price,amount,y,color){
   text(name,y,14,w*.42,color);text(q,y,w*.61,w*.17,color,23,false,true);
   if(!logistics){text(price,y,w*.78,w*.16,color,22,false,true);text(amount,y,w-14,w*.19,color,22,false,true)}
  }
  row(label('Artikel','Item'),label('Menge','Quantity'),label('Preis','Price'),label('Netto','Net'),m+399,'white');
  x.items.slice(start,start+10).forEach(([name,q,p,vat,u],i)=>{
   const y=m+420+i*64;
   if(b.table_style==='striped'&&i%2===0)box(y,64,'#eef3f6');
   if(b.table_style==='lined')box(y+62,1,b.primary);
   row(name,q+' '+u,p.toFixed(2),money(Math.floor((Math.round(q*1000)*Math.round(p*100)+500)/1000)),y+41,'#152c37');
  });
  if(start+10>=x.items.length){
   box(m+1082,3,b.accent);
   if(!logistics){
    text(label('Netto','Net')+' '+money(x.net)+'   /   '+label('Steuer','Tax')+' '+money(x.gross-x.net),m+1135);
    if(x.received)text(label('Verrechnet','Applied')+' '+money(x.received),m+1185);
    text(forms[x.kind][3].split('|')[de?0:1]+' '+money(x.dueCents),m+1250,w,w,b.primary,36,true,true);
   }
   text(x.detail,m+1310);
  }
  box(1580-m/2,2,b.primary);text(b.footer,1630-m/2,0,w-110,b.primary,22);text((1+start/10)+' / '+Math.ceil(x.items.length/10),1630-m/2,w,98,b.primary,21,true,true);
  const data=c.toDataURL('image/jpeg',.94);
  images.push(Uint8Array.from(atob(data.split(',')[1]),ch=>ch.charCodeAt(0)));
  pages.push('<img alt="Page '+images.length+'" src="'+data+'">');
 }
 return {'proof.pdf':pdf(images),'proof.docx':word(images),'proof.html':strToU8('<!doctype html><meta charset="utf-8"><title>Proof</title><style>body{margin:0}img{display:block;width:100%;max-width:210mm;margin:auto;break-after:page}@page{margin:0;size:A4}</style>'+pages.join(''))};
}
