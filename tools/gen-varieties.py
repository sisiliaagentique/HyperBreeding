import json
VAL={r: round(50*1.52**(r-1)/5)*5 for r in range(1,21)}
M=dict(chicken=1.0,pig=1.15,sheep=1.2,cow=1.35,ostrich=1.4,capybara=1.3,bison=1.45,neolapin=1.45)  # < 1.52 so value stays monotonic in global rank across species
T=["yellow","red","blue","purple"]
def rk(t,s): return T.index(t)*5+s
V=[]
def v(id,sp,name,fic,tier,stars,desc,look,src=None,secret=False,merchant=True,auction=True):
    V.append(dict(id=id,speciesId=sp,displayName=name,isFictional=fic,tier=tier,stars=stars,
      baseValue=int(round(VAL[rk(tier,stars)]*M[sp]/5)*5),secret=secret,merchant=merchant,auction=auction,
      look=look,mutationSources=src or [],description=desc))
def L(body,shade,light,accent,pattern="none",extra=None,glow=None):
    d=dict(body=body,shade=shade,light=light,accent=accent,pattern=pattern)
    if extra: d["extra"]=extra
    if glow: d["glow"]=glow
    return d
# chicken
v("leghorn","chicken","Leghorn",False,"yellow",1,"Race italienne, grande pondeuse d'œufs blancs. Plumage blanc, crête rouge simple.",L("#e8e4d8","#b9b2a0","#fbf9f1","#d2423c"))
v("rhode_island","chicken","Rhode Island Red",False,"yellow",2,"Race américaine rustique au plumage acajou profond, bonne pondeuse.",L("#9c4a26","#6e2f17","#c0693b","#d2423c"),[dict(a="leghorn",b="leghorn",chance=0.075)])
v("marans","chicken","Marans",False,"yellow",3,"Race française de Charente-Maritime, célèbre pour ses œufs brun chocolat. Plumage noir cuivré.",L("#3b3530","#24201d","#8a5a2f","#d2423c","speckle",extra="#b07a3a"),[dict(a="rhode_island",b="rhode_island",chance=0.0625),dict(a="leghorn",b="rhode_island",chance=0.0375)])
v("silkie","chicken","Poule Soie (Silkie)",False,"yellow",5,"Plumage duveteux semblable à de la fourrure, peau noire, cinq doigts. Origine asiatique.",L("#f1efe9","#c9c5bb","#ffffff","#5a3e57","fluffy"),[dict(a="marans",b="marans",chance=0.05)])
v("ayam_cemani","chicken","Ayam Cemani",False,"red",3,"Race indonésienne entièrement noire (fibromélanose) : plumage, peau, crête et même os.",L("#1c1b22","#0d0c10","#3a3850","#2a2633"),[dict(a="marans",b="silkie",chance=0.02925),dict(a="silkie",b="silkie",chance=0.0195)])
v("poule_neon","chicken","Poule Néon",True,"blue",1,"Lignée fictive génétiquement modifiée : crête et rémiges luminescentes cyan.",L("#d8f3ef","#8cc8c0","#ffffff","#2ff0e0","glow",glow="#2ff0e0"),[dict(a="ayam_cemani",b="ayam_cemani",chance=0.006)],merchant=False)
v("poule_prismatique","chicken","Poule Prismatique",True,"purple",3,"Variété fictive légendaire : chaque plume diffracte la lumière en arc-en-ciel.",L("#f0d0ff","#a070d0","#ffffff","#ff5ad1","prism",glow="#ff9df0"),[dict(a="poule_neon",b="poule_neon",chance=0.0008),dict(a="poule_neon",b="ayam_cemani",chance=0.0003)],secret=True,merchant=False)
# cow
v("holstein","cow","Prim'Holstein",False,"yellow",1,"Race laitière la plus répandue au monde, robe pie noire.",L("#efece6","#bdb8ae","#ffffff","#22201e","patch",extra="#22201e"))
v("charolaise","cow","Charolaise",False,"yellow",2,"Race bovine française de Bourgogne, robe blanc crème, très musclée.",L("#e9dcc0","#bca983","#f8f0dc","#d8a7a0"),[dict(a="holstein",b="holstein",chance=0.075)])
v("highland","cow","Highland",False,"yellow",4,"Race écossaise rustique à longs poils roux et grandes cornes.",L("#b5602c","#7d3d19","#d88a4e","#efe3c4","shaggy"),[dict(a="charolaise",b="charolaise",chance=0.05)])
v("white_park","cow","White Park",False,"red",2,"Race britannique ancienne et rare : robe blanche, oreilles, museau et pieds noirs.",L("#f2f0ea","#c4c0b6","#ffffff","#1d1b1a","points",extra="#1d1b1a"),[dict(a="highland",b="highland",chance=0.02925)])
v("vache_chromee","cow","Vache Chromée",True,"blue",2,"Variété fictive : pelage métallique réfléchissant, produit un lait au reflet argenté.",L("#a9b6c4","#5f6c7c","#eef4fb","#4d91ff","glow",glow="#9ecbff"),[dict(a="white_park",b="white_park",chance=0.00525)],merchant=False)
v("vache_aurore","cow","Vache Aurore",True,"purple",4,"Variété fictive mythique : des voiles lumineux ondulent sur son dos la nuit.",L("#2b2f55","#171a33","#5b63a8","#59ffb0","aurora",glow="#7dffc4"),[dict(a="vache_chromee",b="vache_chromee",chance=0.0006)],secret=True,merchant=False)
# pig
v("large_white","pig","Large White",False,"yellow",1,"Race porcine d'origine anglaise (Yorkshire), peau rose et oreilles dressées.",L("#f2c6c0","#c98f8a","#ffe3df","#b86a6a"))
v("duroc","pig","Duroc",False,"yellow",2,"Race américaine à robe rousse, oreilles tombantes.",L("#a0452a","#6e2b18","#c76a48","#5a2414"),[dict(a="large_white",b="large_white",chance=0.075)])
v("kunekune","pig","Kunekune",False,"yellow",4,"Petit porc de Nouvelle-Zélande élevé par les Maoris, avec des pampilles sous la mâchoire.",L("#c9a26a","#8f6d3e","#e4c592","#3a2a1a","spots",extra="#3a2a1a"),[dict(a="duroc",b="duroc",chance=0.05)])
v("mangalica","pig","Mangalica",False,"red",1,"Race hongroise à la toison bouclée comme celle d'un mouton.",L("#d9cdb4","#a89a7c","#f2e9d6","#3b2f25","curly"),[dict(a="kunekune",b="kunekune",chance=0.039)])
v("porc_phosphore","pig","Porc Phosphore",True,"blue",3,"Variété fictive : soies phosphorescentes vert pâle visibles dans l'obscurité.",L("#cfe8a8","#8fb06a","#f0ffd6","#7dff5a","glow",glow="#b6ff7a"),[dict(a="mangalica",b="mangalica",chance=0.0045)],merchant=False)
# sheep
v("merinos","sheep","Mérinos",False,"yellow",1,"Race d'origine espagnole réputée pour sa laine très fine.",L("#efe9d8","#c4bb9f","#fffaee","#3a332b","wool"))
v("jacob","sheep","Jacob",False,"yellow",3,"Race britannique pie, souvent dotée de quatre cornes (polycératie).",L("#f0ebe0","#c2baa8","#fffaf0","#2a2522","woolpatch",extra="#2a2522"),[dict(a="merinos",b="merinos",chance=0.0625)])
v("ouessant","sheep","Mouton d'Ouessant",False,"red",2,"Originaire de l'île bretonne d'Ouessant, l'une des plus petites races de moutons au monde.",L("#3b3631","#25211e","#5a524a","#c9b48a","wool"),[dict(a="jacob",b="jacob",chance=0.039)])
v("valais_blacknose","sheep","Nez noir du Valais",False,"red",4,"Race suisse de montagne : laine longue et bouclée, face et genoux noirs.",L("#f3efe6","#c9c1b0","#ffffff","#141210","woolface",extra="#141210"),[dict(a="ouessant",b="ouessant",chance=0.0234)])
v("mouton_cuivre","sheep","Mouton Cuivre",True,"blue",4,"Variété fictive : toison aux reflets de cuivre poli, très recherchée des collectionneurs.",L("#c87a3e","#8a4a1e","#f0b07a","#4fd0c0","wool",glow="#ffb36b"),[dict(a="valais_blacknose",b="valais_blacknose",chance=0.00375)],merchant=False)
v("mouton_stellaire","sheep","Mouton Stellaire",True,"purple",1,"Variété fictive : sa toison sombre est piquetée de points lumineux comme un ciel étoilé.",L("#1f2348","#11132b","#3c4280","#ffffff","stars",glow="#c6d0ff"),[dict(a="mouton_cuivre",b="mouton_cuivre",chance=0.0007)],merchant=False)
# ostrich
v("autruche_noire","ostrich","Autruche noire d'élevage",False,"yellow",5,"Lignée d'élevage sud-africaine (« African Black ») de l'autruche commune.",L("#2a2725","#171513","#4a4540","#e7b9a0","none",extra="#f3f0ea"))
v("autruche_masai","ostrich","Autruche masaï",False,"red",3,"Sous-espèce d'Afrique de l'Est (Struthio camelus massaicus), cou et cuisses rosés chez le mâle.",L("#2d2826","#191513","#4e4641","#e98a8a","none",extra="#f3f0ea"),[dict(a="autruche_noire",b="autruche_noire",chance=0.039)])
v("autruche_leucique","ostrich","Autruche leucique",False,"red",5,"Variante de couleur rare (leucisme) : plumage presque entièrement blanc.",L("#efebe3","#c4beb1","#ffffff","#e7b9a0","none",extra="#ffffff"),[dict(a="autruche_masai",b="autruche_masai",chance=0.0195)])
# capybara
v("capybara","capybara","Capybara",False,"red",1,"Plus grand rongeur du monde, semi-aquatique, originaire d'Amérique du Sud.",L("#8a5d3b","#5e3d25","#a97a54","#3b2718"))
v("capybara_dore","capybara","Capybara Doré",True,"blue",5,"Variété fictive au pelage d'or pâle, d'un calme absolu.",L("#e2b64c","#a47a22","#ffe08a","#7a5410","glow",glow="#ffe08a"),[dict(a="capybara",b="capybara",chance=0.0045)],merchant=False)
v("capybara_lunaire","capybara","Capybara Lunaire",True,"purple",2,"Variété fictive : pelage gris argent marqué d'un croissant lumineux.",L("#c9ccd8","#8a8ea0","#f2f4ff","#ad72f8","crescent",glow="#e2d4ff"),[dict(a="capybara_dore",b="capybara_dore",chance=0.0006)],merchant=False)
# bison
v("bison_plaines","bison","Bison des plaines",False,"red",2,"Sous-espèce Bison bison bison des Grandes Plaines d'Amérique du Nord.",L("#5a3a22","#3a2414","#7a5232","#2a1a10","mane",extra="#3a2414"))
v("bison_bois","bison","Bison des bois",False,"red",4,"Sous-espèce Bison bison athabascae, plus grande, des forêts boréales du Canada.",L("#4a2e1a","#2e1c0e","#6a4528","#1e120a","mane",extra="#2e1c0e"),[dict(a="bison_plaines",b="bison_plaines",chance=0.039)])
v("bison_blanc","bison","Bison blanc",False,"blue",3,"Individus leucistiques ou albinos extrêmement rares, symboles sacrés pour plusieurs peuples autochtones.",L("#ece6da","#bdb4a3","#ffffff","#8a7f6c","mane",extra="#cfc6b4"),[dict(a="bison_bois",b="bison_bois",chance=0.006)],merchant=False)
# neolapin
v("neolapin_cendre","neolapin","Néolapin cendré",True,"red",5,"Espèce fictive issue d'un biolab : lagomorphe trapu dont le pelage pousse en fibre conductrice.",L("#8d8f99","#5d5f69","#b6b8c2","#ff6a8a","none"),merchant=True)
v("neolapin_cyan","neolapin","Néolapin cyan",True,"blue",2,"Variété fictive : fibre bleue électrique, oreilles translucides.",L("#3fb6d8","#1f7c9a","#8ee6ff","#ffffff","glow",glow="#8ee6ff"),[dict(a="neolapin_cendre",b="neolapin_cendre",chance=0.0075)],merchant=False)
v("neolapin_spectre","neolapin","Néolapin Spectre",True,"purple",5,"Variété fictive ultime : un corps presque immatériel qui scintille. Personne n'en a vu deux.",L("#e8e0ff","#a898e0","#ffffff","#ad72f8","spectral",glow="#d6c8ff"),[dict(a="neolapin_cyan",b="neolapin_cyan",chance=0.0005)],secret=True,merchant=False,auction=False)
json.dump(dict(schemaVersion=1,varieties=V),open("data/varieties/varieties.json","w"),ensure_ascii=False,indent=1)
ranks=sorted(set(rk(x["tier"],x["stars"]) for x in V)); print(len(V), ranks==list(range(1,21)))
