# Gera a partir de data-src/br/fontes-2026 (listas tiradas da Wikipédia em dez/2026). Uso: python3 scripts/tp/campeonatos/gerar-competicoes.py
import os
F=os.path.join(os.path.dirname(__file__),'../../../data-src/br/fontes-2026/')
import json,csv
R='/home/user/prancheta-temporadas/data-src/br/'
L=json.load(open(F+'listas.json')); Q=json.load(open(F+'qids.json')); S=json.load(open(F+'slugs.json'))['slug']
res=Q['res']
alias={('pt','Bataguassu Futebol Clube'):'Associação Atlética Bataguassu',('pt','Santa Cruz Futebol Clube (Acre)'):'Santa Cruz Acre Esporte Clube',('pt','Santos Futebol Clube (Amapá)'):'Santos Futebol Clube (Macapá)'}
D=json.load(open(F+'detalhes.json'))['extras']
def slug(lang,t):
    if (lang,t) in alias: return S[D[alias[(lang,t)]]]
    if t=='Humaitá Futebol Clube': return 'humaita'
    if t=='Barcelona Futebol Clube' and lang=='pt': return S['BARCELONA-BA']
    q=(res[lang].get(t) or {}).get('qid')
    if not q or q not in S: raise SystemExit(f'sem slug: {lang} {t}')
    return S[q]
NOME={'AC':'Campeonato Acreano','AL':'Campeonato Alagoano','AP':'Campeonato Amapaense','AM':'Campeonato Amazonense','BA':'Campeonato Baiano','CE':'Campeonato Cearense','DF':'Campeonato Brasiliense','ES':'Campeonato Capixaba','GO':'Campeonato Goiano','MA':'Campeonato Maranhense','MT':'Campeonato Mato-Grossense','MS':'Campeonato Sul-Mato-Grossense','MG':'Campeonato Mineiro','PA':'Campeonato Paraense','PB':'Campeonato Paraibano','PR':'Campeonato Paranaense','PE':'Campeonato Pernambucano','PI':'Campeonato Piauiense','RJ':'Campeonato Carioca','RN':'Campeonato Potiguar','RS':'Campeonato Gaúcho','RO':'Campeonato Rondoniense','RR':'Campeonato Roraimense','SC':'Campeonato Catarinense','SE':'Campeonato Sergipano','SP':'Campeonato Paulista','TO':'Campeonato Tocantinense'}
APELIDO={'SP':'Paulistão','RJ':'Carioca','MG':'Mineiro','RS':'Gauchão','PR':'Paranaense','SC':'Catarinense','BA':'Baianão','PE':'Pernambucano','CE':'Cearense','GO':'Goianão','PA':'Parazão','AM':'Barezão','AC':'Acreano','AL':'Alagoano','AP':'Amapaense','DF':'Candangão','ES':'Capixaba','MA':'Maranhense','MT':'Mato-Grossense','MS':'Sul-Mato-Grossense','PB':'Paraibano','PI':'Piauiense','RN':'Potiguar','RO':'Rondoniense','RR':'Roraimense','SE':'Sergipano','TO':'Tocantinense'}
APROX={'AC','AP','DF','MT','TO','MS','RN','PI','RO'}
def pts(nome='Primeira fase',ini='01-10',fim='02-15',**kw): return {'nome':nome,'tipo':'pontos','datas':[ini,fim],**kw}
def mata(nome,ini,fim,jogos=1,**kw): return {'nome':nome,'tipo':'mata','jogos':jogos,'datas':[ini,fim],**kw}
QF=lambda j=1,**kw: mata('Quartas de final','02-18','02-22' if j==1 else '02-25',j,**kw)
SF=lambda j=1,**kw: mata('Semifinal','02-25','03-01',j,**kw)
FI=lambda j=2,**kw: mata('Final','03-04' if j==2 else '03-07','03-08',j,**kw)
G18=[['G1','G8'],['G2','G7'],['G3','G6'],['G4','G5']]
G14=[['G1','G4'],['G2','G3']]
def rr(n): return [pts()]
F={
 'SP':[pts(modo='potes',grupos=4,cruzados=5),QF(1,entram=['G1-8'],pares=G18),SF(1),FI(2)],
 'RJ':[pts(modo='cruzado',grupos=2),QF(1,entram=['A1','A4','A2','A3','B1','B4','B2','B3'],pares=[['A1','A4'],['A2','A3'],['B1','B4'],['B2','B3']]),SF(2,sorteio=True),FI(1)],
 'MG':[pts(modo='cruzado',grupos=3),SF(2,entram=['1*','2*:1']),FI(1)],
 'GO':[pts(modo='cruzado',grupos=3,fim='02-08'),mata('Quartas de final','02-11','02-15',2,entram=['G1-8'],pares=G18),SF(2),FI(2)],
 'PA':[pts(modo='cruzado',grupos=2),QF(1,entram=['G1-8'],pares=G18),SF(1),FI(2)],
 'PR':[pts(modo='cruzado',grupos=2,fim='02-08'),mata('Quartas de final','02-11','02-15',2,entram=['A1','A4','A2','A3','B1','B4','B2','B3'],pares=[['A1','A4'],['A2','A3'],['B1','B4'],['B2','B3']]),SF(2,pares=[['V1','V2'],['V3','V4']]),FI(2)],
 'SC':[pts(modo='cruzado',grupos=2,fim='02-08'),mata('Quartas de final','02-11','02-15',2,entram=['A1','A4','A2','A3','B1','B4','B2','B3'],pares=[['A1','A4'],['A2','A3'],['B1','B4'],['B2','B3']]),SF(2,pares=[['V1','V4'],['V3','V2']]),FI(2)],
 'RS':[pts(modo='cruzado',grupos=2),QF(1,entram=['A1','B4','A2','B3','B1','A4','B2','A3'],pares=[['A1','B4'],['A2','B3'],['B1','A4'],['B2','A3']]),SF(2),FI(2)],
 'CE':[pts(grupos=2,fim='02-01'),pts('Segunda fase','02-04','02-15',modo='cruzado',gruposFichas=[['A1','A2','A3'],['B1','B2','B3']]),SF(2,entram=['A1','B2','B1','A2'],pares=[['A1','B2'],['B1','A2']]),FI(2)],
 'BA':[pts(),SF(1,entram=['G1-4'],pares=G14),FI(1)],
 'PE':[pts(fim='02-08'),mata('Segunda fase','02-11','02-15',2,entram=['G3','G6','G4','G5'],pares=[['G3','G6'],['G4','G5']]),SF(2,entram=['G1','G2','V1','V2'],pares=[['G1','V2'],['G2','V1']]),FI(2)],
 'PB':[pts(),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'MA':[pts(),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'AL':[pts(),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'SE':[pts(fim='02-08'),mata('Quartas de final','02-11','02-15',1,entram=['G2','G7','G3','G6','G4','G5'],pares=[['G2','G7'],['G3','G6'],['G4','G5']]),SF(2,entram=['G1','V1','V2','V3'],pares=[['G1','V3'],['V1','V2']]),FI(2)],
 'ES':[pts(fim='02-08'),mata('Quartas de final','02-11','02-15',2,entram=['G1-8'],pares=G18,vantagem=True),SF(2),FI(2)],
 'RR':[pts(),SF(1,entram=['G1-4'],pares=G14),FI(1)],
 'AM':[pts(),SF(1,entram=['G1-4'],pares=G14),FI(2)],
 'PI':[pts(),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'RO':[pts(),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'MS':[pts(),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'RN':[pts(),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'MT':[pts(turnos=2,fim='02-22'),SF(2,entram=['G1-4'],pares=G14),FI(2)],
 'AC':[pts(turnos=2,fim='02-28'),FI(2,entram=['G1-2'],pares=[['G1','G2']])],
 'AP':[pts(turnos=2,fim='02-28'),FI(2,entram=['G1-2'],pares=[['G1','G2']])],
 'DF':[pts(turnos=2,fim='02-28'),FI(2,entram=['G1-2'],pares=[['G1','G2']])],
 'TO':[pts(turnos=2,fim='02-28'),FI(2,entram=['G1-2'],pares=[['G1','G2']])],
}
comps=[c for c in json.load(open(R+'competicoes.json')) if c['id'].startswith('br-')]
for c in comps:
    c['categoria']='nacional'; c['dias']=['dom']
    if c['id']=='br-a': c['pausa']=['06-08','07-19']; c['pausaAno']=2026
    if c['id']=='br-b': c['dias']=['sab','dom']
out=list(comps)
for uf in sorted(NOME, key=lambda u: NOME[u]):
    clubes=[slug(l,t) for l,t in L['est'][uf]]
    out.append({'id':'est-'+uf.lower(),'country':'br','type':'league','categoria':'estadual','uf':uf,'name':APELIDO.get(uf,NOME[uf]),'nomeCompleto':NOME[uf]+' 2026','teams':len(clubes),'format':'fases','dias':['sab','qua'],'start':'01-10','end':'03-08','participantes':clubes,'fases':F[uf],
      'source':('Lista montada com clubes do estado na Copa do Brasil/Série D 2026 e edições recentes (Wikipédia): pode não ser a lista exata de 2026' if uf in APROX else 'Wikipédia, artigo da edição 2026 (CC BY-SA)')})
C=L['cdb']
serieA=[o['id'] for o in csv.DictReader(open(R+'clubes-a.csv'),delimiter=';')]
out.append({'id':'cdb','country':'br','type':'cup','categoria':'copa','name':'Copa do Brasil','format':'fases','dias':['qui'],'start':'02-17','end':'12-06',
  'entradas':{'0':[slug(l,t) for l,t in C['r1']],'1':[slug(l,t) for l,t in C['r2']],'2':[slug(l,t) for l,t in C['r3']],'4':serieA},
  'fases':[mata('Primeira fase','02-17','02-19',1,sorteio=True),mata('Segunda fase','02-25','03-05',1,sorteio=True),mata('Terceira fase','03-11','03-12',1,sorteio=True),mata('Quarta fase','03-18','03-19',1,sorteio=True),
           mata('Quinta fase','04-22','05-13',2,sorteio=True),mata('Oitavas de final','07-29','08-06',2,sorteio=True),mata('Quartas de final','08-26','09-03',2,sorteio=True),mata('Semifinal','10-28','11-05',2,sorteio=True),mata('Final','12-09','12-09',1,dias=['qua'])],
  'source':'2026 Copa do Brasil (Wikipédia, CC BY-SA): 126 clubes e fase de entrada de cada um'})
lib=L['lib']
def ls(fase,arr): return [slug('en',x['wiki']) for x in arr if x['fase']==fase]
out.append({'id':'lib','country':'sa','type':'cup','categoria':'continental','name':'Libertadores','nomeCompleto':'Copa Libertadores 2026','format':'fases','dias':['ter'],'start':'02-03','end':'11-28',
  'entradas':{'0':ls('First stage',lib),'1':ls('Second stage',lib),'3':ls('Group stage',lib)},
  'fases':[mata('Primeira fase','02-03','02-10',2,sorteio=True),mata('Segunda fase','02-17','02-24',2,sorteio=True),mata('Terceira fase','03-03','03-10',2,sorteio=True),
           pts('Fase de grupos','04-07','05-26',grupos=8,turnos=2),mata('Oitavas de final','08-11','08-18',2,entram=['1*','2*']),mata('Quartas de final','09-08','09-15',2),mata('Semifinal','10-20','10-27',2),mata('Final','11-28','11-28',1,dias=['sab'])],
  'source':'2026 Copa Libertadores (Wikipédia, CC BY-SA): 47 clubes e fase de entrada'})
sula=L['sula']; pares=[['#'+slug('en',a),'#'+slug('en',b)] for a,b in L['sulaPares']]
out.append({'id':'sula','country':'sa','type':'cup','categoria':'continental','name':'Sul-Americana','nomeCompleto':'Copa Sul-Americana 2026','format':'fases','dias':['qua'],'start':'03-03','end':'11-21',
  'entradas':{'0':ls('First stage',sula),'1':ls('Group stage',sula)},
  'fases':[mata('Primeira fase','03-03','03-05',1,pares=pares),pts('Fase de grupos','04-08','05-27',grupos=8,turnos=2,entram=['V*','N','X:lib:Terceira fase:P*']),
           mata('Playoffs','07-15','07-22',2,entram=['2*','X:lib:Fase de grupos:3*']),mata('Oitavas de final','08-12','08-19',2,entram=['1*','V*']),mata('Quartas de final','09-09','09-16',2),mata('Semifinal','10-21','10-28',2),mata('Final','11-21','11-21',1,dias=['sab'])],
  'source':'2026 Copa Sudamericana (Wikipédia, CC BY-SA): clubes, fase de entrada e confrontos reais da 1ª fase'})
json.dump(out,open(R+'competicoes.json','w'),ensure_ascii=False,indent=1)
print(len(out),'competições'); 
from collections import Counter
print({c['id']:len(c.get('participantes',[])) or sum(len(v) for v in c.get('entradas',{}).values()) for c in out if c['format']=='fases'})
