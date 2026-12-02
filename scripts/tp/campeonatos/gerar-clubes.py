# Gera a partir de data-src/br/fontes-2026 (listas tiradas da Wikipédia em dez/2026). Uso: python3 scripts/tp/campeonatos/gerar-clubes.py
import os
F=os.path.join(os.path.dirname(__file__),'../../../data-src/br/fontes-2026/')
import json,re,unicodedata,csv,sys
R='/home/user/prancheta-temporadas/data-src/br/'
L=json.load(open(F+'listas.json')); Q=json.load(open(F+'qids.json')); D=json.load(open(F+'detalhes.json'))
res=Q['res']; ex=Q['existentes']; det=D['clubes']
extras={'Associação Atlética Bataguassu':D['extras']['Associação Atlética Bataguassu'],'Santa Cruz Acre Esporte Clube':D['extras']['Santa Cruz Acre Esporte Clube'],'Santos Futebol Clube (Macapá)':D['extras']['Santos Futebol Clube (Macapá)']}
alias={('pt','Bataguassu Futebol Clube'):'Associação Atlética Bataguassu',('pt','Santa Cruz Futebol Clube (Acre)'):'Santa Cruz Acre Esporte Clube',('pt','Santos Futebol Clube (Amapá)'):'Santos Futebol Clube (Macapá)'}
# clubes existentes
exist={}
for f in ['clubes-a.csv','clubes-b.csv','clubes-c.csv','clubes-d.csv']:
    for o in csv.DictReader(open(R+f),delimiter=';'): exist[o['id']]=o
def qid(lang,t):
    if (lang,t) in alias: return extras[alias[(lang,t)]]
    if t=='Humaitá Futebol Clube': return 'HUMAITA'
    if t=='Barcelona Futebol Clube' and lang=='pt': return 'BARCELONA-BA'
    return (res[lang].get(t) or {}).get('qid')
def ascii_(s): return unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode()
TIRA=r'\b(Esporte Clube|Futebol Clube|Football Club|Foot-Ball Club|Fútbol Club|Futebol e Regatas|Futebol e Esporte|Atlético Clube|Social Clube|Sport Club|Sporting Club|Esporte e Cultura|Associação Atlética|Associação Desportiva|Associação Esportiva|Associação Cultural Esporte Clube|Associação Cultural e Desportiva|Associação Acadêmica e Desportiva|Associação|Sociedade Esportiva e Recreativa|Sociedade Esportiva|Sociedade Desportiva|Clube Esportivo|Clube Atlético|Centro Esportivo|Clube Recreativo e Atlético|Clube|Ltda|SAF|de Futebol|Esportivo|Recreativo|Atlética|Desportiva|Esporte|Sport|Futebol|Club)\b'
def curto(rot):
    s=re.sub(r'\(.*?\)','',rot)
    s=re.sub(TIRA,' ',s)
    s=re.sub(r'\s+',' ',s).strip(' -')
    return s or rot
UFDE={'Acre':'AC','Alagoas':'AL','Amapá':'AP','Amazonas':'AM','Bahia':'BA','Ceará':'CE','Distrito Federal':'DF','Espírito Santo':'ES','Goiás':'GO','Maranhão':'MA','Mato Grosso':'MT','Mato Grosso do Sul':'MS','Minas Gerais':'MG','Pará':'PA','Paraíba':'PB','Paraná':'PR','Pernambuco':'PE','Piauí':'PI','Rio de Janeiro':'RJ','Rio Grande do Norte':'RN','Rio Grande do Sul':'RS','Rondônia':'RO','Roraima':'RR','Santa Catarina':'SC','Sergipe':'SE','São Paulo':'SP','Tocantins':'TO'}
PAIS={'ARG':'ARG','BOL':'BOL','CHI':'CHI','COL':'COL','ECU':'EQU','PAR':'PAR','PER':'PER','URU':'URU','VEN':'VEN','BRA':'BRA'}
uf={}   # qid -> uf/pais
nomeTab={} # qid -> nome de exibição vindo das tabelas
for u,l in L['est'].items():
    for lang,t in l:
        q=qid(lang,t)
        if q: uf.setdefault(q,u)
cdbE=json.load(open(F+'cdb-por-estado.json'))
for est,l in cdbE.items():
    for t,_ in l:
        q=qid('en',t)
        if q: uf.setdefault(q,UFDE.get(est,''))
for x in L['lib']+L['sula']:
    q=qid('en',x['wiki'])
    if q:
        if x['pais']!='BRA': uf[q]=PAIS[x['pais']]
        nomeTab.setdefault(q,x['nome'])
# CdB títulos sem estado conhecido: pega do texto do qualificador já coberto; restantes resolvidos depois
REP_UF={'SP':24,'RJ':20,'MG':20,'RS':20,'PR':20,'SC':20,'GO':17,'BA':17,'PE':17,'CE':17,'PA':17}
PAIS_BASE={'ARG':62,'URU':55,'COL':56,'PAR':54,'EQU':55,'CHI':52,'PER':50,'BOL':46,'VEN':44}
GRANDES={'Boca Juniors':18,'River Plate':18,'Racing':10,'Estudiantes':8,'San Lorenzo':6,'Peñarol':12,'Nacional':0,'Olimpia':8,'Cerro Porteño':8,'Independiente del Valle':10,'LDU Quito':10,'Atlético Nacional':8,'Millonarios':6,'Universitario':6,'Alianza Lima':5,'Libertad':4,'Rosario Central':6,'Lanús':6,'Junior':4,'Santa Fe':3,'Bolívar':4,'The Strongest':3,'Barcelona':6,'Universidad de Chile':5,'Universidad Católica':4,'Sporting Cristal':4,'Independiente Medellín':3,'América de Cali':4}
fase_lib={}
for x in L['lib']:
    q=qid('en',x['wiki']); fase_lib[q]=x['fase']
for x in L['sula']:
    q=qid('en',x['wiki']); fase_lib.setdefault(q,'Sula '+x['fase'])
nomesUsados={o['nome'] for o in exist.values()}
FIX={'Q18477226':'Pombal','Q123846733':'Pantanal','Q109003140':'Galo Maringá','Q7208003':'Foz do Iguaçu','Q107565474':'Cruzeiro-AL','Q135643989':'Murici','Q10372701':'Forte','Q131743681':'Atlético-PI','Q2868248':'Vasco-AC','Q4381286':'Inter-SM','Q4749633':'América-SE','Q4810205':'Guarany-SE','Q5399153':'Patos','Q4816960':'Atlético Cajazeirense','Q2735045':'Desportiva Ferroviária','Q7896875':'URT','Q114367469':'Jaboatão','Q2067028':'Genus','Q4955379':'Bragantino-PA','Q18470781':'Andraus','Q4817003':'Rio Negro-RR','Q4817000':'Progresso-RR','Q3458836':'River-PI','Q7337402':'River-RR','Q7071377':'Náutico-RR','Q3509867':'São Raimundo-AM','Q2622502':'São Raimundo-PA','Q10375664':'São Francisco-PA','Q1417183':'Racing-URU','Q276533':'Racing','Q105484053':'Libertad-EQU','Q848642':'Libertad','Q2308911':'U. Católica-EQU','Q427446':'Universidad Católica','Q603101':'Nacional-PAR','Q499616':'Nacional','Q6957259':'Nacional de Patos','Q5136204':'Garcilaso','Q602397':'Cusco','Q3076549':'Universidad Central','Q628860':'Deportivo La Guaira','Q5160062':'Confiança-PB','Q10373823':'Capixaba','Q3487431':'Serra','Q2565717':'Potiguar de Mossoró','Q16494884':'Gloriense'}
linhasBR=[];linhasSA=[];slug={}
for q,e in ex.items(): slug[q]=e
slug['HUMAITA']='humaita'
PARE={'DEPORTIVO','DEPORTES','ATLETICO','CLUB','SPORTIVO','ACADEMIA','REAL','CF','FC','DE','DO','DA','DOS','DAS','DEL','LA','LAS','LOS','U','UNIVERSIDAD'}
def sig(n):
    base=re.sub(r'-[A-Z]{2,3}$','',n)
    a=[w for w in re.sub(r'[^A-Z0-9 ]',' ',ascii_(base).upper()).split()]
    b=[w for w in a if w not in PARE] or a
    if not b: return 'XXX'
    if b[0] in ('SAN','SANTA','SAO','SANTO') and len(b)>1: return ('S'+b[1][:2])
    if b[0].isdigit() and len(b)>1: return (b[0]+b[1])[:3]
    if len(b)>1 and len(b[0])<3: return (b[0]+b[1])[:3]
    return (b[0]+'XXX')[:3]
todosQ=set(uf)|set(nomeTab)
for (lang,t) in [tuple(x) for x in L['titulos']]:
    q=qid(lang,t)
    if q: todosQ.add(q)
novos=[q for q in sorted(todosQ) if q not in slug]
slugsUsados=set(exist)
for q in novos:
    d=det.get(q,{})
    if q=='BARCELONA-BA':
        d={'rotulo':'Barcelona de Ilhéus','cidade':'Ilhéus','estadio':'Estádio Mário Pessoa','capacidade':'','corpo':'1E3A8A','calcao':'FFFFFF','pt':''}
    rot=d.get('rotulo') or d.get('rotuloPt') or q
    u=uf.get(q,'')
    estrangeiro=u in PAIS_BASE
    nome=nomeTab.get(q) if estrangeiro else curto(rot)
    if q=='BARCELONA-BA': nome='Barcelona de Ilhéus'
    nome=FIX.get(q,nome)
    if nome in nomesUsados: nome=f'{nome}-{u}' if u else nome+'-2'
    nomesUsados.add(nome)
    s=re.sub(r'[^a-z0-9]+','-',ascii_(nome).lower()).strip('-')
    while s in slugsUsados: s+='-2'
    slugsUsados.add(s); slug[q]=s
    cor=lambda v: ('#'+re.sub(r'[^0-9A-Fa-f]','',v)[:6].lower()) if re.fullmatch(r'#?[0-9A-Fa-f]{6}',v.strip() or 'x') else ''
    cap=str(d.get('capacidade','')).replace('+','').split('.')[0]
    if estrangeiro:
        f=fase_lib.get(q,'')
        rep=PAIS_BASE[u]+(6 if f=='Group stage' else 3 if f=='Second stage' else 1 if f=='First stage' else 0)+(2 if f.startswith('Sula Group') else 0)+GRANDES.get(nomeTab.get(q,''),0)
        linhasSA.append([s,nome,sig(nome),u,d.get('cidade',''),'',d.get('estadio',''),cap,min(90,rep),cor(d.get('corpo','')),cor(d.get('calcao','')),'', 'Libertadores/Sul-Americana 2026',d.get('pt') or '', 'sa'])
    else:
        rep=REP_UF.get(u,13)
        linhasBR.append([s,nome,sig(nome),u,d.get('cidade',''),'',d.get('estadio',''),cap,rep,cor(d.get('corpo','')),cor(d.get('calcao','')),'', 'Estadual/Copa do Brasil 2026',d.get('pt') or '', 'br-e'])
cab='id;nome;sigla;uf;cidade;divisao;estadio;capacidade;reputacao;cor1;cor2;escudo;classificacao;wiki;nivel'
for arq,l in [('clubes-estaduais.csv',linhasBR),('clubes-sul-americanos.csv',linhasSA)]:
    with open(R+arq,'w') as f:
        f.write(cab+'\n'); [f.write(';'.join(str(c).replace(';',',') for c in x)+'\n') for x in l]
json.dump({'slug':slug,'alias':{f'{k[0]}:{k[1]}':v for k,v in alias.items()}},open(F+'slugs.json','w'),ensure_ascii=False,indent=1)
print('BR novos',len(linhasBR),'SA',len(linhasSA))
for x in linhasBR: print(' ',x[0],'|',x[1],'|',x[2],'|',x[3],'|',x[4])
print('---');
for x in linhasSA: print(' ',x[0],'|',x[1],'|',x[2],'|',x[3],'|',x[8])
