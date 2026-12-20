"""Read publisher typography and spatial offer ownership, never a brand list."""
import hashlib,json,re,sys,unicodedata
from datetime import date
import fitz

def category(name):
 s=unicodedata.normalize('NFKD',name).encode('ascii','ignore').decode().lower()
 if re.search(r'jaatel|pakaste',s):return 'Pakasteet'
 if re.search(r'pasteija|leip|leiv|piirakka|munkki|sampyl|donitsi|pulla',s):return 'Leipomo'
 if re.search(r'mikroateria|pizza|valmisateria',s):return 'Valmisruoka'
 if re.search(r'vanuk|mousse|juusto|maito|jogur|rahka|kerma',s):return 'Maitotuotteet'
 if re.search(r'kirjolohi|lohi|kala|katkarapu',s):return 'Kala'
 if re.search(r'jauheliha|kana|siivet|makkara|uunilenkki|poprilli|kinkku|broiler|liha|pors',s):return 'Liha & makkarat'
 if re.search(r'tomaatti|omena|kiivi|luumu|salaatti|peruna|porkkana|banaani|hedelm|vihann',s):return 'Hevi'
 return 'Muut'

def parse(filename, edition="eurospar"):
 data=open(filename,'rb').read();doc=fitz.open(stream=data,filetype='pdf')
 pages=[]
 for page in doc:
  blocks=page.get_text('dict')['blocks']
  spans=[{**span,'block':index} for index,block in enumerate(blocks) for line in block.get('lines',[]) for span in line['spans']]
  pages.append({'text':page.get_text(),'width':page.rect.width,'height':page.rect.height,'spans':spans})
 return parse_pages(pages,hashlib.sha256(data).hexdigest(),edition)

def parse_pages(pages,digest,edition="eurospar"):
 tokmanni=edition=="tokmanni"
 heading="RUOKA" if tokmanni else "EUROSPAR"
 text=' '.join(p['text'] for p in pages)
 issue=re.search(heading+r'\s+(\d{1,2}(?:\s*[-–]\s*\d{1,2})?)/(?:20)?(\d{2})\b',text)
 date_pattern=r'(\d{1,2})\.\s*(?:(\d{1,2})\.\s*)?[–-]\s*(?:[a-z]{2}\s+)?(\d{1,2})\.(\d{1,2})\.(20\d{2})'
 def periods(matches):
  result=[]
  for first,first_month,last,last_month,year in matches:
   month=int(first_month or last_month)
   end_year=int(year)
   start_year=end_year-(month>int(last_month))
   result.append((date(start_year,month,int(first)).isoformat(),date(end_year,int(last_month),int(last)).isoformat()))
  return result
 dates=periods(re.findall(date_pattern,text,re.I))
 if not issue or not dates:raise ValueError('Missing publisher issue/validity')
 issue_id=re.sub(r'\s+','',issue[1]).replace('–','-')+'/'+issue[2]
 # The store footer states the edition period. Shorter cover offers and
 # coupon dates in the body must not determine the publication validity.
 footer_periods=periods(re.findall(r'(?:tarjoukset (?:ovat )?voimassa[^.!?]{0,180}?|myymälöissä\s+)(?:[a-zåäö]+sta\s+[a-zåäö]+(?:hin|oon|een|iin)\s+)'+date_pattern,text,re.I))
 if footer_periods:
  start,end=min(footer_periods)
  if any(a<start or b>end for a,b in footer_periods):raise ValueError('Conflicting publisher publication validity')
 elif len(set(dates))==1:
  start,end=dates[0]
 else:
  raise ValueError('Missing unambiguous publisher publication validity')
 validity={'from':start,'to':end}
 if tokmanni:
  footer=re.search(r'ruokakaupoissamme:\s*(.*?)\s+tai niin kauan', ' '.join(text.split()),re.I)
  stores=[]
  if footer:
   names=re.sub(r'\(rajoitettu valikoima\)','',footer[1],flags=re.I)
   names=re.sub(r'Oulu\s*\(Jukola,\s*Kaijo\)', 'Oulu Jukola, Oulu Kaijonharju', names, flags=re.I)
   stores=list(dict.fromkeys(part.strip() for part in re.split(r',|\s+ja\s+',names) if part.strip()))
 else:
  store_lines=[line for p in pages for line in p['text'].splitlines() if line.count('|')>=2]
  stores=list(dict.fromkeys(part.strip().title() for line in store_lines for part in line.split('|') if part.strip()))
 if not stores:raise ValueError('Publisher store coverage missing')
 offers=[]
 for page_number,p in enumerate(pages,1):
  page_dates=periods(re.findall(r'(?:tämän sivun )?tarjoukset (?:ovat )?voimassa (?:ensi viikon )?[a-z]+[-–][a-z]+\s+'+date_pattern,' '.join(p['text'].split()),re.I))
  if len(set(page_dates))>1:raise ValueError(f'Conflicting validity on page {page_number}')
  page_start,page_end=page_dates[0] if page_dates else (start,end)
  if not start<=page_start<=page_end<=end:raise ValueError(f'Invalid validity on page {page_number}')
  spans=p['spans']
  headings=sorted([s for s in spans if ('-Bd' in s['font'] or 'Bold' in s['font']) and 'Digital' not in s['font'] and '|' not in s['text'] and 7<=s['size']<=12 and 0<s['bbox'][1]<p['height']*.92 and re.search(r'[A-ZÅÄÖ]{3}',s['text'])],key=lambda s:(s['bbox'][1],s['bbox'][0]))
  titles=[]
  for h in headings:
   prev=next((t for t in reversed(titles) if (abs(t['x']-h['bbox'][0])<3 or (tokmanni and t['block'] is not None and t['block']==h.get('block'))) and 0<h['bbox'][1]-t['lastY']<18),None)
   if prev:prev['name']+=' '+h['text'].strip();prev['lastY']=h['bbox'][1]
   else:titles.append({'x':h['bbox'][0],'y':h['bbox'][1],'lastY':h['bbox'][1],'name':h['text'].strip(),'block':h.get('block')})
  wholes=[s for s in spans if 'Digital' in s['font'] and s['size']>=40 and re.fullmatch(r'\d{1,2}',s['text'].strip())]
  wholes=[s for s in wholes if not any(o['size']>s['size']*1.3 and abs(s['bbox'][0]-o['bbox'][2])<8 and (abs(s['bbox'][1]-o['bbox'][1])<o['size']*.3 or o['bbox'][1]<s['bbox'][1]<s['bbox'][3]<o['bbox'][3]) for o in wholes)]
  percent_blocks={s['block'] for s in spans if s['text'].strip()=='%' and 'Digital' in s['font'] and 'block' in s}
  wholes=[s for s in wholes if s.get('block') not in percent_blocks]
  product_dates={}
  for badge in (s for s in spans if 'Digital' in s['font'] and re.fullmatch(r'\d{1,2}\.[–-]\d{1,2}\.\d{1,2}\.',s['text'].strip())):
   bx,by,*_=badge['bbox']
   candidates=[(abs(bx-t['x']),i) for i,t in enumerate(titles) if (-12 if tokmanni else 0)<bx-t['x']<.25*p['width'] and (abs(by-t['lastY'])<.25*p['height'] if tokmanni else 0<by-t['lastY']<.09*p['height'])]
   if not candidates:raise ValueError(f'No product for validity label on page {page_number}')
   _,i=min(candidates)
   badge_dates=periods(re.findall(date_pattern,badge['text'].strip()+page_start[:4]))
   if len(badge_dates)!=1 or not page_start<=badge_dates[0][0]<=badge_dates[0][1]<=page_end or i in product_dates:
    raise ValueError(f'Invalid product validity on page {page_number}')
   product_dates[i]=badge_dates[0]
  used=set()
  for whole in wholes:
   wx,wy,wr,_=whole['bbox']
   cents=[s for s in spans if 'Digital' in s['font'] and .35*whole['size']<s['size']<.8*whole['size'] and re.fullmatch(r'\d{2}',s['text'].strip()) and abs(s['bbox'][0]-wr)<8 and abs(s['bbox'][1]-wy)<whole['size']*.3]
   if not cents:
    cents=[s for s in spans if 'Digital' in s['font'] and .35*whole['size']<s['size']<.8*whole['size'] and re.fullmatch(r'\d{2}',s['text'].strip()) and abs(s['bbox'][0]-wr)<8 and wy<s['bbox'][1]<s['bbox'][3]<whole['bbox'][3]]
   if len(cents)!=1:raise ValueError(f'Ambiguous publisher price cents on page {page_number}: {whole}')
   heading_y=max(wy,cents[0]['bbox'][1]-whole['size']*.1)
   candidates=[(heading_y-t['lastY']+abs(wx-t['x'])*.2,i) for i,t in enumerate(titles) if (-.08 if tokmanni else -.025)*p['width']<wx-t['x']<.25*p['width'] and (-25 if tokmanni else 0)<heading_y-t['lastY']<.4*p['height']]
   candidates.sort()
   if not candidates:raise ValueError(f'Price without product heading: page {page_number}, {whole}')
   if len(candidates)>1 and candidates[1][0]-candidates[0][0]<10:raise ValueError('Ambiguous price ownership')
   ti=candidates[0][1]
   if ti in used:raise ValueError(f'Multiple prices on page {page_number}: {titles[ti]} at {wx},{wy}')
   used.add(ti);t=titles[ti]
   details=sorted([s for s in spans if 'Digital' not in s['font'] and s['size']<=12 and (abs(s['bbox'][0]-t['x'])<3 or (tokmanni and t['block'] is not None and s.get('block')==t['block'])) and t['y']-20<s['bbox'][1]<t['lastY']+55],key=lambda s:s['bbox'][1])
   context=' '.join(s['text'].strip() for s in details)
   brands=[s['text'].strip() for s in details if s['bbox'][1]<t['y']-2 and re.search(r'[A-ZÅÄÖ]',s['text'])]
   name=' '.join(brands+[t['name']])
   normal=re.search(r'Norm\.\s*(\d+[,.]\d{2}(?:[–-]\d+[,.]\d{2})?)(?:/(kpl|pkt|kg))?',context)
   unit=re.search(r'\((\d+[,.]\d{2}(?:[–-]\d+[,.]\d{2})?)/(kg|l)\)',context)
   size=re.search(r'(\d+(?:[,.]\d+)?(?:[–-]\d+(?:[,.]\d+)?)?\s*(?:g|kg|ml|l))\b',t['name'])
   if not size:
    for detail in details:
     size=re.fullmatch(r'(?:n\.\s*)?(?:\d+\s*%\s*)?(\d+(?:[,.]\d+)?(?:[–-]\d+(?:[,.]\d+)?)?\s*(?:g|kg|ml|l))',detail['text'].strip())
     if size:break
   quantity=[s for s in spans if 'Digital' in s['font'] and re.fullmatch(r'\d+\s+(kpl|pkt|ps|rs|prk|pussia)',s['text'].strip(),re.I) and abs(s['bbox'][0]-wx)<whole['size'] and wy-25<s['bbox'][1]<wy+12]
   if len(quantity)>1:raise ValueError('Ambiguous multi-buy quantity')
   q=re.fullmatch(r'(\d+)\s+(\w+)',quantity[0]['text'].strip()) if quantity else None
   price_unit_labels=[s for s in spans if 'Digital' in s['font']
    and s['text'].strip().lower() in {'kilo','pkt','kpl','ps','rs','prk','pussi','säkki','rasia'}
    and abs(s['bbox'][0]-cents[0]['bbox'][0])<whole['size']*.65
    and cents[0]['bbox'][3]-whole['size']*.12<s['bbox'][1]<cents[0]['bbox'][3]+whole['size']*.65]
   label=min(price_unit_labels,key=lambda s:abs(s['bbox'][1]-cents[0]['bbox'][3]),default=None)
   kilo=label is not None and label['text'].strip().lower()=='kilo'
   restriction_starts=[span for span in spans if span['text'].strip().startswith('Enintään') and (
    span in details or
    (t['x']<=span['bbox'][0]<t['x']+.25*p['width'] and wy+whole['size']*.6<span['bbox'][1]<wy+whole['size']+15)
   )]
   restrictions=[]
   for restriction_start in restriction_starts:
    block=restriction_start.get('block')
    restriction=' '.join(span['text'].strip() for span in spans if block is not None and span.get('block')==block and span['bbox'][1]>=restriction_start['bbox'][1]).strip() if block is not None else restriction_start['text'].strip()
    if 'talous' in restriction:restrictions.append(restriction)
   offer_start,offer_end=product_dates.get(ti,(page_start,page_end))
   offer_price=(100*int(whole['text'])+int(cents[0]['text']))/100
   offers.append({'id':f'{edition}:{issue_id}:{page_number}:{ti+1}','name':name.lower(),'category':category(name),'offerPrice':offer_price,'priceBasis':'multi-buy-total' if q else 'per-kg' if kilo else 'single-unit','multiUnit':{'quantity':int(q[1]),'unit':q[2].lower()} if q else None,'normalPrice':normal[1] if normal else None,'normalUnit':normal[2] if normal else None,'unitPrice':unit[1] if unit else None,'unitPriceUnit':unit[2] if unit else None,'size':size[1] if size else None,'packCount':None,'discountPercent':None,'restriction':' '.join(restrictions) or None,'isWeightedProduct':kilo,'offerUnit':'kg' if kilo else None,'eans':[],'identityStatus':'leaflet-only','identityReason':'Publisher PDF; EAN not inferred','chain':'TOKMANNI' if tokmanni else 'EUROSPAR','storeType':'Tokmanni' if tokmanni else 'EUROSPAR','source':'Tokmanni Ruokasanomat' if tokmanni else 'EUROSPAR tarjouslehti','issue':issue_id,'validFrom':offer_start,'validTo':offer_end,'stores':stores,'page':page_number,'sourceEvidence':{'pdfSha256':digest,'heading':[t['x'],t['y']],'price':list(whole['bbox'])}})
  # Handle standalone percentage badges only after fixed prices have claimed
  # their products. A supplementary discount beside a price is not a campaign.
  for badge in (s for s in spans if s.get('block') in percent_blocks and s['text'].strip().isdigit()):
   percent=int(badge['text'].strip())
   bx,by,*_=badge['bbox']
   candidates=[(by-t['lastY'],i) for i,t in enumerate(titles) if i not in used and abs(bx-t['x'])<.08*p['width'] and 0<by-t['lastY']<.18*p['height']]
   if not candidates or not 0<percent<=100:continue
   _,i=min(candidates)
   t=titles[i]
   offer_start,offer_end=product_dates.get(i,(page_start,page_end))
   regular_only=any('normaalihintaisista' in span['text'].lower() and abs(span['bbox'][0]-bx)<.06*p['width'] and 0<span['bbox'][1]-by<.1*p['height'] for span in spans)
   offers.append({
    'id':f'{edition}:{issue_id}:{page_number}:campaign-{i+1}','name':t['name'].lower(),
    'category':category(t['name']),'offerPrice':None,'campaignType':'campaign','discountPercent':percent,
    'restriction':'Normaalihintaisista tuotteista.' if regular_only else None,
    'validFrom':offer_start,'validTo':offer_end,'stores':stores,'page':page_number,
    'sourceEvidence':{'pdfSha256':digest,'heading':[t['x'],t['y']],'percentage':list(badge['bbox'])},
   })
   used.add(i)
  if len(used)!=len(titles):
   unmatched=[{'name':t['name'],'x':round(t['x'],1),'y':round(t['y'],1)} for i,t in enumerate(titles) if i not in used]
   raise ValueError(f'Incomplete PDF coverage on page {page_number}: {len(used)}/{len(titles)} product headings; unmatched={json.dumps(unmatched,ensure_ascii=False)}')
 if not offers:raise ValueError('No publisher offers')
 return {'issue':issue_id,'validity':validity,'stores':stores,'offers':offers}

if __name__=='__main__':print(json.dumps(parse(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else 'eurospar'),ensure_ascii=False))
