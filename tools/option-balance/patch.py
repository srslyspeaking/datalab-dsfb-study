import json,sys
f=sys.argv[1]; b=json.load(open(f))
P=json.loads(sys.stdin.read())
for id,ch in P.items():
  for k,(i,en,zh) in enumerate([(c[0],c[1],c[2]) for c in ch]):
    b.setdefault(id,{"o":[None]*4,"oz":[None]*4})
    b[id]['o'][i]=en; b[id]['oz'][i]=zh
json.dump(b,open(f,'w'),ensure_ascii=False,indent=0)
