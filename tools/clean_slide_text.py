import json,glob,os,re
from wordfreq import zipf_frequency as Z
PUA=re.compile(r'[-�]')
FOOT=re.compile(r'^\d*\s*(Data Science for Business|商业数据科学|数据科学促进商业)\s*\d*$',re.I)
def letters(s): return len(re.findall(r'[A-Za-z一-鿿]',s))
def junk(s):
    if re.search(r'[一-鿿]',s): return False
    toks=re.findall(r'[A-Za-z]+',s)
    return 1<=len(toks)<=4 and all(len(t)<=2 or Z(t.lower(),'en')<1.5 for t in toks)
def classify(line):
    """return ('keep', text) | ('foot', None) | ('fig', None)"""
    s=line.strip()
    if not s: return ('fig',None)
    if FOOT.match(s): return ('foot',None)
    s2=re.sub(r'\s*(\d+\s+)?(\d{2}/\d{2}/\d{4}\s*)?(Foundations\s*-\s*Chapter\s*\d+\.\s*)?Data Science for Business\s*\d*\s*$','',s).strip()
    if not s2: return ('foot',None)
    s=s2
    if PUA.search(s):
        r=re.sub(r'\s+',' ',PUA.sub(' ',s)).strip(' :;,-')
        if '=' in r or letters(r)<6 or junk(r): return ('fig',None)
        s=r
    if re.search(r'={4,}|-{6,}|_{6,}',s): return ('fig',None)
    if re.fullmatch(r'[\d\s\.,;:%+\-−=*/()\[\]{}|<>^~]+',s): return ('fig',None)
    if len(s)<=3 and letters(s)<=3: return ('fig',None)
    if len(s)<=8 and letters(s)==0: return ('fig',None)
    non=len(re.sub(r'\s','',s))
    if non>=6 and letters(s)/non<0.45: return ('fig',None)
    if junk(s): return ('fig',None)
    return ('keep',s)
MK_EN='[Figure / formula — kept as-is in the slide image]'
MK_ZH='〔这里是图或公式：原样保留在课件图里，不做逐字翻译〕'
def run():
    tot=0; pages=0; kept=0
    for f in sorted(glob.glob('slide-data/*.json')):
        data=json.load(open(f))
        for p in data:
            t=p['text'].split('\n'); z=(p.get('translation') or '').split('\n')
            if len(z)<len(t): z=z+['']*(len(t)-len(z))
            kt=[]; kz=[]; marked=False; fig=False
            for a,b in zip(t,z):
                c,s=classify(a)
                if c=='foot': continue
                if c=='fig':
                    fig=True; tot+=1
                    if not marked and p['kind'] not in ('cover','agenda'): kt.append(MK_EN); kz.append(MK_ZH)
                    marked=True
                    continue
                if s!=a.strip(): kept+=1
                kt.append(s); kz.append(re.sub(r'\s+',' ',PUA.sub(' ',b)).strip())
            nfig=sum(1 for a in t if classify(a)[0]=='fig')
            if fig: pages+=1
            if nfig>=3 or (any(PUA.search(a) for a in t) and p['kind'] in ('formula','chart')): p['hasFigure']=True
            else: p.pop('hasFigure',None)
            p['text']='\n'.join(kt); p['translation']='\n'.join(kz)
            if isinstance(p.get('focus'),list): p['focus']=[s for c,s in map(classify,p['focus']) if c=='keep']
        json.dump(data,open(f,'w'),ensure_ascii=False,indent=1)
    print('removed',tot,'pages with figure',pages,'lines rescued',kept)
if __name__=='__main__': run()
