import json
VAL={r: round(50*1.52**(r-1)/5)*5 for r in range(1,21)}
M=dict(chicken=1.0,pig=1.15,sheep=1.2,cow=1.35,ostrich=1.4,capybara=1.3,bison=1.45,neolapin=1.45,duck=1.4,goat=1.3,alpaca=1.4,lumen=1.48,turkey=1.25,goose=1.3,quail=1.1,guineafowl=1.15,donkey=1.35,horse=1.45,buffalo=1.4,rabbit=1.2,emu=1.45,peafowl=1.45,yak=1.45,reindeer=1.45,voltortue=1.48,meduson=1.48,salamandre=1.49,pigeon=1.1,pheasant=1.2,guineapig=1.05,snail=1.15,silkworm=1.25,bee=1.3,cricket=1.0,llama=1.3,dromedary=1.4,zebu=1.35,reddeer=1.4,boar=1.2,mouflon=1.25,muskox=1.45,moose=1.45,rhea=1.4,vicuna=1.48,crocodile=1.45,lumicorne=1.48,nuagelle=1.48,mycelien=1.49,swan=1.3,partridge=1.1,dove=1.05,chinchilla=1.25,mealworm=1.0,butterfly=1.3,fallowdeer=1.35,bactrian=1.4,mithun=1.35,peccary=1.2,eland=1.45,guanaco=1.42,cassowary=1.45,iguana=1.3,paca=1.25,prismouche=1.48,cristalisse=1.48,orageon=1.48,pyrolapin=1.49,lunacerf=1.49)  # < 1.52 so value stays monotonic in global rank across species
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
# duck
v("pekin","duck","Canard de Pékin",False,"yellow",1,"Race chinoise au plumage blanc crème et au bec orange, très répandue en élevage.",L("#f1ead6","#c4b99c","#fffaf0","#e8902e"))
v("coureur_indien","duck","Coureur indien",False,"yellow",3,"Canard au port vertical presque comme une bouteille ; il court au lieu de se dandiner.",L("#b8875a","#7f5a39","#d9ad80","#4a5a2a","speckle",extra="#8f6644"),[dict(a="pekin",b="pekin",chance=0.0625)])
v("rouen","duck","Canard de Rouen",False,"yellow",4,"Grande race normande au plumage de type colvert, tête verte chez le mâle.",L("#7a6a58","#4e4236","#a08c74","#2f7a4a","patch",extra="#3a6a4a"),[dict(a="coureur_indien",b="coureur_indien",chance=0.05)])
v("cayuga","duck","Cayuga",False,"red",2,"Race américaine au plumage noir à reflets vert scarabée.",L("#1e2420","#101411","#2f4a3a","#1f1f1f","glow",glow="#3fae6a"),[dict(a="rouen",b="rouen",chance=0.039)])
v("canard_mercure","duck","Canard Mercure",True,"blue",3,"Variété fictive : plumage de métal liquide qui reflète le ciel comme un miroir.",L("#c8d0d8","#7c8692","#f4f8fc","#4d91ff","glow",glow="#bcd6ff"),[dict(a="cayuga",b="cayuga",chance=0.006)],merchant=False)
# goat
v("alpine","goat","Chèvre alpine",False,"yellow",1,"Race laitière française des Alpes, robe chamoisée à raie dorsale noire.",L("#a87a4e","#7a5434","#c89a6a","#2a1e16","points",extra="#2a1e16"))
v("saanen","goat","Saanen",False,"yellow",2,"Race laitière suisse entièrement blanche, très productive.",L("#f2eee4","#c8c0ae","#ffffff","#e3b0a0"),[dict(a="alpine",b="alpine",chance=0.075)])
v("anglo_nubienne","goat","Anglo-nubienne",False,"yellow",4,"Race aux longues oreilles tombantes et au profil busqué, lait riche.",L("#8a5a3a","#5e3c26","#b07a52","#e8d8c0","spots",extra="#e8d8c0"),[dict(a="saanen",b="saanen",chance=0.05)])
v("angora","goat","Chèvre angora",False,"red",1,"Race d'Anatolie dont la toison bouclée donne le mohair.",L("#eeeae0","#c4bcaa","#ffffff","#d8c8a8","curly"),[dict(a="anglo_nubienne",b="anglo_nubienne",chance=0.039)])
v("valais_col_noir","goat","Col noir du Valais",False,"red",3,"Race suisse de montagne : avant du corps noir, arrière blanc, longs poils.",L("#f0ece2","#c8c0b0","#ffffff","#141210","shaggy",extra="#141210"),[dict(a="angora",b="angora",chance=0.0234)])
v("chevre_basalte","goat","Chèvre Basalte",True,"blue",4,"Variété fictive : pelage noir minéral strié de veines de magma orangé.",L("#2a2624","#161412","#4a4440","#ff7a2a","aurora",glow="#ff9a4a"),[dict(a="valais_col_noir",b="valais_col_noir",chance=0.00375)],merchant=False)
v("chevre_eclipse","goat","Chèvre Éclipse",True,"purple",3,"Variété fictive : un disque d'ombre cerclé de lumière glisse lentement sur son flanc.",L("#1a1830","#0e0d1c","#2e2c50","#ffe6a0","crescent",glow="#ffe6a0"),[dict(a="chevre_basalte",b="chevre_basalte",chance=0.0006)],secret=True,merchant=False)
# alpaca
v("huacaya","alpaca","Alpaga Huacaya",False,"red",1,"Type d'alpaga le plus courant, toison dense et frisée comme une peluche.",L("#d8c0a0","#a88e6e","#f0dcc0","#3a2a1e","fluffy"))
v("suri","alpaca","Alpaga Suri",False,"red",3,"Type rare d'alpaga dont la fibre pend en longues mèches soyeuses.",L("#efe4d0","#c0b29a","#fffaf0","#3a2a1e","wool"),[dict(a="huacaya",b="huacaya",chance=0.039)])
v("alpaga_gris_rose","alpaca","Alpaga gris rosé",False,"red",5,"Couleur de toison rare et recherchée, mélange de fibres grises et fauves.",L("#a8959a","#7a6a70","#c8b8bc","#3a2a2e","speckle",extra="#c08a8a"),[dict(a="suri",b="suri",chance=0.0195)])
v("alpaga_givre","alpaca","Alpaga Givre",True,"blue",4,"Variété fictive : chaque fibre se termine par un cristal de givre qui ne fond jamais.",L("#dff2ff","#9cc4dc","#ffffff","#4d91ff","stars",glow="#bfe6ff"),[dict(a="alpaga_gris_rose",b="alpaga_gris_rose",chance=0.00375)],merchant=False)
# lumen (fictional)
v("lumen_ambre","lumen","Lumen ambré",True,"red",4,"Espèce fictive de biolab : larve séricigène géante qui file une soie phosphorescente.",L("#e0a850","#a8742a","#ffd890","#6a3a10","glow",glow="#ffd27a"))
v("lumen_azur","lumen","Lumen azur",True,"blue",1,"Variété fictive : sa soie bleutée éclaire faiblement le labo la nuit.",L("#6ab0ff","#3a74c0","#bfe0ff","#1a2a6a","glow",glow="#9ccfff"),[dict(a="lumen_ambre",b="lumen_ambre",chance=0.0075)],merchant=False)
v("lumen_nacre","lumen","Lumen nacré",True,"blue",5,"Variété fictive aux anneaux irisés comme l'intérieur d'un coquillage.",L("#f0e8f8","#b8a8d0","#ffffff","#ad72f8","prism",glow="#f0d8ff"),[dict(a="lumen_azur",b="lumen_azur",chance=0.0045)],merchant=False)
v("lumen_diademe","lumen","Lumen Diadème",True,"purple",2,"Variété fictive légendaire : une couronne de filaments lumineux se dresse sur sa tête.",L("#2a1840","#160c24","#4a2e70","#ad72f8","spectral",glow="#d6b8ff"),[dict(a="lumen_nacre",b="lumen_nacre",chance=0.0006)],merchant=False)
# ── 0.4 content ──
# turkey
v("dinde_bronze","turkey","Dinde bronzée",False,"yellow",1,"Race américaine classique au plumage bronze à reflets métalliques ; le mâle fait la roue.",L("#5a4232","#3a2a1e","#8a6a4a","#c83a3a","speckle",extra="#2f5a4a"))
v("dinde_sologne","turkey","Dinde noire de Sologne",False,"yellow",3,"Race française ancienne au plumage noir à reflets verts, rustique et élevée en plein air.",L("#24262a","#141518","#3a4a44","#c83a3a"),[dict(a="dinde_bronze",b="dinde_bronze",chance=0.0625)])
v("royal_palm","turkey","Royal Palm",False,"yellow",5,"Dinde ornementale américaine au plumage blanc finement liseré de noir.",L("#efebe2","#c4beb1","#ffffff","#c83a3a","woolpatch",extra="#1e1c1a"),[dict(a="dinde_sologne",b="dinde_sologne",chance=0.05)])
v("bourbon_red","turkey","Bourbon Red",False,"red",2,"Race du Kentucky au plumage acajou, rémiges et queue blanches.",L("#8a3a22","#5e2414","#b0603a","#c83a3a","points",extra="#f0e8dc"),[dict(a="royal_palm",b="royal_palm",chance=0.039)])
v("dindon_vitrail","turkey","Dindon Vitrail",True,"blue",1,"Variété fictive : sa roue est faite de plumes translucides colorées comme un vitrail.",L("#3a4a6a","#22304a","#6a86b0","#ff5a7a","prism",glow="#ffd0f0"),[dict(a="bourbon_red",b="bourbon_red",chance=0.0075)],merchant=False)
# goose
v("oie_toulouse","goose","Oie de Toulouse",False,"yellow",1,"Grande oie grise du Sud-Ouest, calme et lourde, élevée pour ses œufs et son duvet.",L("#8a8c88","#5e605c","#b8bab4","#e8902e","none"))
v("oie_emden","goose","Oie d'Emden",False,"yellow",2,"Race allemande entièrement blanche, grande et rustique.",L("#f2f0ea","#c6c2b8","#ffffff","#e8902e"),[dict(a="oie_toulouse",b="oie_toulouse",chance=0.075)])
v("oie_cygnoide","goose","Oie cygnoïde",False,"yellow",4,"Oie domestique d'Asie issue de l'oie cygnoïde, reconnaissable à la bosse sur le bec.",L("#b8a080","#8a7458","#d8c4a4","#2a2420","none"),[dict(a="oie_emden",b="oie_emden",chance=0.05)])
v("oie_sebastopol","goose","Oie de Sébastopol",False,"red",3,"Race aux plumes frisées et bouclées qui retombent jusqu'au sol.",L("#f4f2ec","#cac6bc","#ffffff","#e8902e","curly"),[dict(a="oie_cygnoide",b="oie_cygnoide",chance=0.0234)])
v("oie_nimbus","goose","Oie Nimbus",True,"blue",5,"Variété fictive au plumage vaporeux qui laisse derrière elle une traînée de brume.",L("#e4ecf6","#a8b8cc","#ffffff","#7ab8ff","fluffy",glow="#d8ecff"),[dict(a="oie_sebastopol",b="oie_sebastopol",chance=0.0045)],merchant=False)
# quail
v("caille_japon","quail","Caille du Japon",False,"yellow",1,"Petite caille domestique (Coturnix japonica) qui pond un œuf moucheté presque chaque jour.",L("#9a7a52","#6a5236","#c4a47a","#3a2a1a","speckle",extra="#4a3826"))
v("caille_tuxedo","quail","Caille Tuxedo",False,"yellow",2,"Variété de couleur de la caille du Japon, dos sombre et poitrine blanche.",L("#2e2a26","#1a1816","#f0ebe0","#3a2a1a","points",extra="#f0ebe0"),[dict(a="caille_japon",b="caille_japon",chance=0.075)])
v("caille_celadon","quail","Caille Céladon",False,"yellow",4,"Lignée de caille du Japon qui pond des œufs bleu-vert pâle.",L("#a89070","#786448","#ccb896","#7ac8b8","speckle",extra="#5a4a36"),[dict(a="caille_tuxedo",b="caille_tuxedo",chance=0.05)])
v("caille_quartz","quail","Caille Quartz",True,"blue",2,"Variété fictive : plumes cristallines qui tintent légèrement quand elle s'ébroue.",L("#e8e0f4","#b0a4cc","#ffffff","#ad72f8","stars",glow="#e8d8ff"),[dict(a="caille_celadon",b="caille_celadon",chance=0.006)],merchant=False)
# guineafowl
v("pintade_perlee","guineafowl","Pintade grise perlée",False,"yellow",2,"Volaille d'origine africaine au plumage gris semé de points blancs, très bruyante et vigilante.",L("#4a4c54","#2e3036","#6a6c76","#3a8acc","spots",extra="#f0f0f0"))
v("pintade_lavande","guineafowl","Pintade lavande",False,"yellow",4,"Variété de couleur gris lavande, toujours perlée de blanc.",L("#8a8aa4","#62627a","#aaaac4","#3a8acc","spots",extra="#f4f4ff"),[dict(a="pintade_perlee",b="pintade_perlee",chance=0.05)])
v("pintade_blanche","guineafowl","Pintade blanche",False,"red",1,"Variété entièrement blanche, rare dans les basses-cours.",L("#f2f0ea","#c8c4ba","#ffffff","#d84a4a"),[dict(a="pintade_lavande",b="pintade_lavande",chance=0.039)])
v("pintade_constellation","guineafowl","Pintade Constellation",True,"blue",3,"Variété fictive : chacune de ses perles brille comme une étoile.",L("#1e2244","#10132a","#343a70","#ffe6a0","stars",glow="#fff0c0"),[dict(a="pintade_blanche",b="pintade_blanche",chance=0.0045)],merchant=False)
# donkey
v("ane_provence","donkey","Âne de Provence",False,"yellow",2,"Race française gris tourterelle marquée d'une croix sombre sur le dos et les épaules.",L("#9a9088","#6e665e","#c0b8b0","#2a2420","none"))
v("ane_cotentin","donkey","Âne du Cotentin",False,"yellow",3,"Race normande gris cendré, docile, à la croix de Saint-André bien marquée.",L("#8a8a8c","#5e5e62","#b0b0b4","#1e1e20","none"),[dict(a="ane_provence",b="ane_provence",chance=0.0625)])
v("ane_miniature","donkey","Âne miniature méditerranéen",False,"yellow",4,"Petit âne originaire de Sicile et de Sardaigne, moins d'un mètre au garrot.",L("#7a6656","#54443a","#a08a78","#2a2420","none"),[dict(a="ane_cotentin",b="ane_cotentin",chance=0.05)])
v("baudet_poitou","donkey","Baudet du Poitou",False,"red",2,"Grand âne français au poil long qui forme des cadenettes ; la race a frôlé l'extinction.",L("#4a3a2e","#2e241c","#6a5646","#c8b8a0","shaggy"),[dict(a="ane_miniature",b="ane_miniature",chance=0.039)])
v("ane_comete","donkey","Âne Comète",True,"blue",2,"Variété fictive : sa crinière laisse une traînée lumineuse quand il trotte.",L("#d8dce8","#9aa0b4","#ffffff","#59c8ff","glow",glow="#a8e4ff"),[dict(a="baudet_poitou",b="baudet_poitou",chance=0.006)],merchant=False)
# horse
v("comtois","horse","Comtois",False,"yellow",3,"Cheval de trait du massif du Jura, robe alezane aux crins lavés presque blonds.",L("#8a4a26","#5e3018","#b06a3e","#efd8a0","points",extra="#efd8a0"))
v("percheron","horse","Percheron",False,"yellow",5,"Cheval de trait du Perche, souvent gris pommelé, puissant et calme.",L("#b8b8bc","#86868c","#dcdce0","#3a3a40","spots",extra="#8a8a92"),[dict(a="comtois",b="comtois",chance=0.0625)])
v("frison","horse","Frison",False,"red",2,"Race néerlandaise toujours noire, aux longs crins et aux fanons abondants.",L("#1e1c1e","#0e0d0e","#3a383c","#2a2a2e","none"),[dict(a="percheron",b="percheron",chance=0.039)])
v("akhal_teke","horse","Akhal-Teké",False,"red",5,"Race du Turkménistan dont la robe a des reflets métalliques dorés.",L("#d8a84a","#a47822","#f4d080","#6a4a1a","glow",glow="#ffe8a0"),[dict(a="frison",b="frison",chance=0.0195)])
v("cheval_nebuleuse","horse","Cheval Nébuleuse",True,"purple",2,"Variété fictive : une nébuleuse violette tourne lentement dans sa robe sombre.",L("#2a1e44","#160f28","#4a3a7a","#ff7ad8","aurora",glow="#e8b8ff"),[dict(a="akhal_teke",b="akhal_teke",chance=0.0006)],secret=True,merchant=False)
# buffalo
v("bufflonne_med","buffalo","Bufflonne méditerranéenne",False,"yellow",3,"Buffle d'eau élevé en Campanie pour le lait de la mozzarella di bufala.",L("#3a3634","#24201e","#56504c","#cfc6b4","none"))
v("carabao","buffalo","Carabao",False,"yellow",5,"Buffle des marais des Philippines, animal de trait et symbole national.",L("#5a524e","#3a3432","#7a706a","#cfc6b4","none"),[dict(a="bufflonne_med",b="bufflonne_med",chance=0.0625)])
v("murrah","buffalo","Murrah",False,"red",1,"Race laitière indienne noir de jais aux cornes enroulées en spirale serrée.",L("#141214","#080708","#2e2a2e","#bcb0a0","none"),[dict(a="carabao",b="carabao",chance=0.039)])
v("buffle_obsidienne","buffalo","Buffle Obsidienne",True,"blue",5,"Variété fictive : cuir vitreux noir aux arêtes coupantes de lumière verte.",L("#1a2420","#0c1210","#2e4a40","#5affb0","aurora",glow="#8affc8"),[dict(a="murrah",b="murrah",chance=0.0045)],merchant=False)
# rabbit
v("fauve_bourgogne","rabbit","Fauve de Bourgogne",False,"yellow",1,"Race française rustique au pelage fauve uniforme.",L("#c8864a","#94602e","#e8aa6e","#e8a0a0"))
v("angora_francais","rabbit","Angora français",False,"yellow",3,"Lapin à long poil soyeux, peigné ou épilé à la mue pour la fibre angora.",L("#f2eee6","#c8c2b6","#ffffff","#e8a0a0","fluffy"),[dict(a="fauve_bourgogne",b="fauve_bourgogne",chance=0.0625)])
v("belier_francais","rabbit","Bélier français",False,"yellow",4,"Grand lapin aux oreilles tombantes, calme et lourd.",L("#8a7a6a","#5e5246","#ae9e8c","#4a3e34","spots",extra="#5e5246"),[dict(a="angora_francais",b="angora_francais",chance=0.05)])
v("castor_rex","rabbit","Castor Rex",False,"red",1,"Mutation française au poil court, dense et velouté comme celui d'un castor.",L("#6a4a32","#46301e","#8e6a4c","#2a1a10","none"),[dict(a="belier_francais",b="belier_francais",chance=0.039)])
v("lapin_opale","rabbit","Lapin Opale",True,"blue",3,"Variété fictive : pelage nacré qui change de teinte selon l'angle.",L("#e8f0f4","#a8bcc8","#ffffff","#ff9ad8","prism",glow="#f0e0ff"),[dict(a="castor_rex",b="castor_rex",chance=0.0045)],merchant=False)
# emu
v("emeu","emu","Émeu",False,"red",2,"Grand oiseau coureur d'Australie ; la femelle pond des œufs vert sombre.",L("#5a4a3a","#3a2e24","#7a6650","#3a5a8a","shaggy"))
v("emeu_blanc","emu","Émeu blanc",False,"red",4,"Forme leucique rare de l'émeu, plumage blanc crème.",L("#eee8dc","#c4bcac","#ffffff","#8a9ab0","shaggy"),[dict(a="emeu",b="emeu",chance=0.039)])
v("emeu_malachite","emu","Émeu Malachite",True,"blue",2,"Variété fictive aux plumes vert malachite veinées comme la pierre.",L("#2a7a5a","#1a523c","#4aa87e","#c8ffe0","aurora",glow="#8affc8"),[dict(a="emeu_blanc",b="emeu_blanc",chance=0.006)],merchant=False)
# peafowl
v("paon_bleu","peafowl","Paon bleu",False,"red",1,"Paon indien (Pavo cristatus) : le mâle renouvelle chaque année sa traîne ocellée à la mue.",L("#2a5aa8","#1a3a74","#4a8ad8","#e8c24a","none",extra="#2e7a4a"))
v("paon_blanc","peafowl","Paon blanc",False,"red",3,"Forme leucique du paon bleu, entièrement blanche, ocelles en relief.",L("#f4f2ee","#ccc8c0","#ffffff","#e0dcd2"),[dict(a="paon_bleu",b="paon_bleu",chance=0.039)])
v("paon_panache","peafowl","Paon panaché",False,"red",5,"Variété de couleur où le bleu du paon est taché de blanc.",L("#2a5aa8","#1a3a74","#4a8ad8","#3aa87a","patch",extra="#f4f2ee"),[dict(a="paon_blanc",b="paon_blanc",chance=0.0195)])
v("paon_hologramme","peafowl","Paon Hologramme",True,"purple",3,"Variété fictive légendaire : sa traîne projette des images flottantes.",L("#c8f0ff","#70b0d8","#ffffff","#ff7ad8","prism",glow="#c0f0ff"),[dict(a="paon_panache",b="paon_panache",chance=0.0005)],secret=True,merchant=False)
# yak
v("yak","yak","Yak domestique",False,"red",1,"Bovin des hauts plateaux de l'Himalaya ; son sous-poil, le khullu, est très doux.",L("#3a2e26","#241c16","#5a4a3e","#d9cfb5","shaggy"))
v("yak_blanc","yak","Yak blanc de Tianzhu",False,"red",3,"Population de yaks entièrement blancs du Gansu, en Chine.",L("#f0ece4","#c8c0b2","#ffffff","#8a8070","shaggy"),[dict(a="yak",b="yak",chance=0.039)])
v("yak_glacier","yak","Yak Glacier",True,"blue",1,"Variété fictive : toison bleutée où se forment de petites stalactites de glace.",L("#bfe0f4","#80a8c8","#eaf6ff","#4d91ff","shaggy",glow="#bfe6ff"),[dict(a="yak_blanc",b="yak_blanc",chance=0.0075)],merchant=False)
# reindeer
v("renne","reindeer","Renne de toundra",False,"red",2,"Cervidé arctique dont les deux sexes portent des bois, perdus et repoussés chaque année.",L("#7a6250","#544234","#a08670","#efe6d4","points",extra="#efe6d4"))
v("renne_blanc","reindeer","Renne blanc",False,"red",4,"Forme leucique rare du renne, presque entièrement blanche.",L("#eeeae2","#c6c0b4","#ffffff","#bcb2a0","none"),[dict(a="renne",b="renne",chance=0.039)])
v("renne_boreal","reindeer","Renne Boréal",True,"blue",4,"Variété fictive : ses bois s'illuminent des couleurs d'une aurore boréale.",L("#4a5a7a","#2e3a54","#7088aa","#59ffb0","aurora",glow="#7dffc4"),[dict(a="renne_blanc",b="renne_blanc",chance=0.00375)],merchant=False)
# voltortue (fictional, lab)
v("voltortue_cuivre","voltortue","Voltortue cuivrée",True,"red",5,"Espèce fictive de biolab : tortue dont la carapace stocke une charge électrique douce.",L("#b8743a","#82501e","#e0a066","#4ad0ff","none"))
v("voltortue_ion","voltortue","Voltortue ionique",True,"blue",3,"Variété fictive : des arcs bleutés courent entre les écailles de sa carapace.",L("#3a8ab0","#22607e","#6ac0e8","#c8f4ff","glow",glow="#9ce8ff"),[dict(a="voltortue_cuivre",b="voltortue_cuivre",chance=0.0045)],merchant=False)
v("voltortue_plasma","voltortue","Voltortue Plasma",True,"purple",4,"Variété fictive légendaire : carapace de plasma contenu, chaude au toucher.",L("#c84ae0","#8a2aa0","#f08aff","#ffffff","spectral",glow="#f0b0ff"),[dict(a="voltortue_ion",b="voltortue_ion",chance=0.0005)],secret=True,merchant=False,auction=False)
# meduson (fictional, lab)
v("meduson_brume","meduson","Méduson brumeux",True,"red",4,"Espèce fictive de biolab : méduse terrestre qui flotte à un pas du sol en sécrétant une gelée.",L("#c8d8e8","#8aa0b8","#eef6ff","#ff9ac8","none",glow="#e0f0ff"))
v("meduson_corail","meduson","Méduson corail",True,"blue",1,"Variété fictive aux filaments corail qui scintillent dans le noir.",L("#ff9a8a","#c8665a","#ffd0c4","#ffffff","glow",glow="#ffc0b0"),[dict(a="meduson_brume",b="meduson_brume",chance=0.0075)],merchant=False)
v("meduson_abyssal","meduson","Méduson Abyssal",True,"purple",2,"Variété fictive : corps d'encre traversé de points lumineux comme les abysses.",L("#141a3a","#0a0e22","#2a3470","#5ae0ff","stars",glow="#8ae8ff"),[dict(a="meduson_corail",b="meduson_corail",chance=0.0006)],merchant=False)
# salamandre (fictional, lab)
v("salamandre_braise","salamandre","Salamandre braise",True,"red",3,"Espèce fictive de biolab : salamandre dont les écailles mues gardent la chaleur des heures.",L("#2a2220","#161210","#4a3a34","#ff7a2a","spots",extra="#ffb020"))
v("salamandre_magma","salamandre","Salamandre magma",True,"blue",2,"Variété fictive : peau noire fendue de rivières de lave.",L("#3a1e16","#20100a","#5a3226","#ff5a1a","aurora",glow="#ff9a4a"),[dict(a="salamandre_braise",b="salamandre_braise",chance=0.006)],merchant=False)
v("salamandre_solaire","salamandre","Salamandre Solaire",True,"purple",5,"Variété fictive ultime : elle brille comme une petite étoile et réchauffe tout le labo.",L("#ffd84a","#e0a020","#fff4b0","#ff6a2a","glow",glow="#fff0a0"),[dict(a="salamandre_magma",b="salamandre_magma",chance=0.0004)],secret=True,merchant=False,auction=False)
# ── 0.6 content: chained species (each variety mutates from the previous pair) ──
def _chance(src, tgt):
    st, tt, ts = src[0], tgt[0], tgt[1]
    if tt == "purple": return 0.0005
    if tt == "blue": return 0.0075 if ts == 1 else 0.006 if ts == 2 else 0.0045
    if tt == "red": return 0.039 if st == "red" or ts <= 2 else 0.0234 if ts == 3 else 0.0195
    return 0.075 if ts == 2 else 0.0625 if ts == 3 else 0.05
def C(sp, rows):
    prev = None
    for r in rows:
        vid, name, fic, tier, stars, desc, look = r[:7]
        kw = r[7] if len(r) > 7 else {}
        src = [dict(a=prev[0], b=prev[0], chance=_chance(prev[1], (tier, stars)))] if prev else None
        if tier in ("blue", "purple") and "merchant" not in kw: kw = dict(kw, merchant=False)
        v(vid, sp, name, fic, tier, stars, desc, look, src, **kw)
        prev = (vid, (tier, stars))
C("pigeon", [
 ("pigeon_mondain","Mondain",False,"yellow",1,"Race française de pigeon de chair, massive et calme, élevée depuis le XIXe siècle.",L("#c8c8cc","#8e8e96","#e8e8ec","#c86a8a")),
 ("pigeon_paon","Pigeon Paon",False,"yellow",3,"Pigeon d'ornement à la queue dressée en éventail de trente plumes ou plus.",L("#f4f2ee","#c8c4bc","#ffffff","#e8a0a0","fluffy")),
 ("pigeon_boulant","Boulant",False,"yellow",5,"Pigeon capable de gonfler son jabot comme un ballon ; race de concours.",L("#5a6a8a","#3a4660","#8a9aba","#c86a8a","speckle",extra="#e8e8f0")),
 ("pigeon_jacobin","Jacobin",False,"red",1,"Pigeon au capuchon de plumes qui encadre toute la tête, connu depuis le XVIe siècle.",L("#8a2a2a","#5e1a1a","#b04a4a","#f4f0e8","points",extra="#f4f0e8")),
 ("pigeon_argent","Messager d'Argent",True,"blue",2,"Variété fictive au plumage chromé qui renvoie la lumière comme un miroir.",L("#d8e0e8","#9aa6b4","#ffffff","#59c8ff","glow",glow="#d0f0ff")),
])
C("pheasant", [
 ("faisan_commun","Faisan de Colchide",False,"yellow",2,"Le faisan commun des campagnes européennes ; le coq porte un collier blanc et des joues rouges.",L("#a85a2a","#74381a","#d07a3a","#2a6a4a","speckle",extra="#3a2414")),
 ("faisan_venere","Faisan vénéré",False,"yellow",4,"Faisan de Chine à la queue la plus longue du monde, jusqu'à deux mètres chez le coq.",L("#d8a84a","#a47822","#f4d080","#1e1c1a","spots",extra="#1e1c1a")),
 ("faisan_dore","Faisan doré",False,"red",2,"Faisan des montagnes de Chine : huppe dorée, poitrine écarlate, cape orange rayée.",L("#d8402a","#a02a1a","#f0684a","#ffd23a","points",extra="#ffd23a")),
 ("faisan_amherst","Faisan de Lady Amherst",False,"red",4,"Faisan des forêts de Birmanie et du Yunnan, à la cape blanche liserée de noir.",L("#2a5a4a","#1a3a30","#4a8a6a","#d8402a","woolpatch",extra="#f4f2ee")),
 ("faisan_phenix","Faisan Phénix",True,"blue",3,"Variété fictive : sa longue queue rougeoie comme une braise quand il s'envole.",L("#ff7a2a","#c84a10","#ffb060","#ffe68a","glow",glow="#ffc070")),
])
C("guineapig", [
 ("cobaye_anglais","Anglais à poil court",False,"yellow",1,"Le cochon d'Inde le plus courant, au poil lisse ; élevé au Pérou pour sa viande sous le nom de cuy.",L("#c8864a","#94602e","#e8aa6e","#f4e8d8","patch",extra="#f4e8d8")),
 ("cobaye_abyssin","Abyssin",False,"yellow",2,"Race au poil dur formant des rosettes réparties sur tout le corps.",L("#6a4a32","#46301e","#8e6a4c","#e8dcc8","shaggy")),
 ("cobaye_peruvien","Péruvien",False,"yellow",4,"Race à poil très long qui peut dépasser cinquante centimètres.",L("#efe6d4","#c4b8a2","#ffffff","#8a6a4a","fluffy")),
 ("cobaye_skinny","Skinny",False,"red",1,"Lignée quasiment sans poils, à la peau rose et douce, apparue dans un laboratoire canadien.",L("#e8b0a0","#c08070","#f8d0c4","#3a2a24")),
 ("cobaye_arcenciel","Cobaye Arc-en-ciel",True,"blue",1,"Variété fictive dont le pelage dessine des bandes de toutes les couleurs.",L("#f0d0e0","#b090a8","#ffffff","#7ac8ff","prism",glow="#ffe0f0")),
])
C("snail", [
 ("petit_gris","Petit-gris",False,"yellow",1,"Escargot (Cornu aspersum aspersum) élevé en France pour la table et pour sa bave, utilisée en cosmétique.",L("#a88a5a","#6e5636","#d0b080","#5a4a3a","speckle",extra="#4a3826")),
 ("gros_gris","Gros-gris",False,"yellow",3,"Sous-espèce plus grosse (Cornu aspersum maxima) originaire d'Afrique du Nord, très répandue en héliciculture.",L("#8a6a42","#5a4228","#b08a5a","#4a3a2a","speckle",extra="#3a2a1a")),
 ("escargot_bourgogne","Escargot de Bourgogne",False,"red",1,"Helix pomatia, gros escargot européen protégé à l'état sauvage ; son élevage est difficile.",L("#c8a878","#94784a","#e8d0a0","#6a5a4a")),
 ("escargot_opalin","Escargot Opalin",True,"blue",2,"Variété fictive à la coquille nacrée qui change de couleur selon l'angle.",L("#e8e0f4","#a8a0c4","#ffffff","#ff9ad8","prism",glow="#f0e0ff")),
])
C("silkworm", [
 ("bombyx_blanc","Bombyx à cocons blancs",False,"yellow",2,"Ver à soie domestique (Bombyx mori) ; un cocon donne un fil continu de près d'un kilomètre.",L("#f0ece2","#c8c2b4","#ffffff","#bcb4a4")),
 ("bombyx_jaune","Bombyx à cocons jaunes",False,"yellow",4,"Races anciennes, notamment des Cévennes et de Chine, qui filent un cocon jaune d'or.",L("#f0e0b0","#c8b480","#fff4d0","#e8b830")),
 ("bombyx_zebre","Bombyx zébré",False,"red",2,"Mutation connue des séricicultreurs : la chenille porte des bandes sombres sur chaque segment.",L("#e8e4dc","#b8b0a4","#ffffff","#2a2420")),
 ("ver_lunaire","Ver Lunaire",True,"blue",4,"Variété fictive qui file une soie argentée phosphorescente.",L("#c8d8f0","#8aa0c8","#eef4ff","#7ab8ff","glow",glow="#c8e0ff")),
])
C("bee", [
 ("abeille_noire","Abeille noire",False,"yellow",2,"Apis mellifera mellifera, l'abeille locale d'Europe de l'Ouest, rustique et économe.",L("#3a3028","#221c16","#5a4a3a","#e8c860")),
 ("abeille_buckfast","Buckfast",False,"yellow",4,"Lignée créée par le frère Adam à l'abbaye de Buckfast (Angleterre), douce et productive.",L("#c8902a","#946418","#e8b84a","#2a2018")),
 ("abeille_carnica","Carnica",False,"red",1,"Abeille carniolienne des Alpes slovènes, grise et très calme.",L("#8a8478","#5e5a52","#b0aa9e","#e8c860")),
 ("abeille_ambre","Abeille d'Ambre",True,"blue",3,"Variété fictive au corps translucide couleur d'ambre ; son miel brille dans le noir.",L("#ffb84a","#d08a1a","#ffe0a0","#ffffff","glow",glow="#ffd890")),
])
C("cricket", [
 ("grillon_domestique","Grillon domestique",False,"yellow",1,"Acheta domesticus, l'insecte le plus élevé pour la farine protéinée.",L("#a8844a","#74582e","#c8a46a","#3a2a1a")),
 ("grillon_champetre","Grillon champêtre",False,"yellow",3,"Gryllus campestris, le grillon noir des prairies qui chante devant son terrier.",L("#2a2420","#16120f","#4a3e34","#d8a840")),
 ("grillon_tropical","Grillon tropical",False,"yellow",5,"Gryllodes sigillatus, petit grillon rayé apprécié en élevage pour sa croissance rapide.",L("#c8a878","#94784a","#e8d0a0","#4a3a2a","speckle",extra="#4a3a2a")),
 ("grillon_neon","Grillon Néon",True,"blue",1,"Variété fictive dont les élytres s'illuminent au rythme de son chant.",L("#3affb0","#1ab078","#a0ffd8","#ffffff","glow",glow="#8affc8")),
])
C("llama", [
 ("lama_ccara","Lama Ccara",False,"yellow",2,"Lama « classique » à poil court, utilisé comme animal de bât dans les Andes.",L("#a8784a","#74502e","#c8986a","#3a2a1a")),
 ("lama_tapada","Lama laineux",False,"yellow",4,"Lama à toison longue et dense, élevé pour la laine.",L("#efe6d4","#c4b8a2","#ffffff","#8a6a4a","wool")),
 ("lama_appaloosa","Lama tacheté",False,"red",2,"Robe blanche semée de taches sombres, recherchée en élevage d'agrément.",L("#f0ece4","#c8c0b2","#ffffff","#3a2a1a","spots",extra="#4a3a2a")),
 ("lama_cristal","Lama de Cristal",True,"blue",2,"Variété fictive à la toison de givre qui tinte quand il marche.",L("#d8ecf8","#98b8d0","#f4fbff","#7ac8ff","wool",glow="#d0ecff")),
])
C("dromedary", [
 ("dromadaire","Dromadaire",False,"yellow",3,"Chameau à une bosse d'Afrique du Nord et d'Arabie ; son lait est riche en vitamine C.",L("#c8a070","#94744a","#e4c494","#6a4a2a")),
 ("waddah","Waddah",False,"red",1,"Race blanche de la péninsule arabique, élevée pour le lait et les concours de beauté.",L("#f2ece0","#c8bfae","#ffffff","#a89070")),
 ("majaheem","Majaheem",False,"red",3,"Race arabe à la robe noire, la plus productive en lait.",L("#2a221e","#160f0c","#4a3e36","#8a7458")),
 ("dromadaire_mirage","Dromadaire Mirage",True,"blue",4,"Variété fictive dont la silhouette ondule comme un mirage dans la chaleur.",L("#f0c890","#c09060","#fff0c8","#ff9a5a","spectral",glow="#ffe0b0")),
])
C("zebu", [
 ("zebu_brahman","Brahman",False,"yellow",2,"Zébu américain gris clair à la bosse marquée, très résistant à la chaleur.",L("#c8c4bc","#94908a","#e4e0d8","#3a3430")),
 ("zebu_gir","Gir",False,"yellow",4,"Race laitière indienne aux longues oreilles pendantes et au front bombé.",L("#a8502a","#74341a","#c8703e","#f0e0c8","patch",extra="#f0e0c8")),
 ("zebu_nelore","Nelore",False,"yellow",5,"Zébu blanc d'origine indienne, première race bovine du Brésil.",L("#f2efe8","#c8c4b8","#ffffff","#3a3430")),
 ("zebu_sahiwal","Sahiwal",False,"red",2,"Race laitière rouge du Pendjab, réputée pour son lait et sa rusticité.",L("#a8442a","#74301a","#c8603e","#2a2018")),
 ("zebu_totem","Zébu Totem",True,"blue",2,"Variété fictive dont la bosse porte des motifs lumineux gravés.",L("#4a3a6a","#2e2448","#6a5a9a","#ffd23a","aurora",glow="#ffe68a")),
])
C("reddeer", [
 ("cerf_elaphe","Cerf élaphe",False,"yellow",3,"Grand cervidé d'Europe ; élevé en Nouvelle-Zélande et en Écosse, il perd ses bois chaque printemps.",L("#8a5a3a","#5e3c24","#ae7a52","#d8c8a8")),
 ("wapiti","Wapiti",False,"red",1,"Sous-espèce nord-américaine, plus grande, au cri puissant pendant le brame.",L("#a8784a","#74502e","#c8986a","#4a3020","points",extra="#4a3020")),
 ("cerf_blanc","Cerf blanc",False,"red",4,"Forme leucique rare du cerf élaphe, longtemps considérée comme un symbole royal.",L("#f2efe8","#c8c2b4","#ffffff","#d8c8a8")),
 ("cerf_sylvestre","Cerf Sylvestre",True,"blue",3,"Variété fictive dont les bois se couvrent de mousse et de petites fleurs.",L("#5a6a3a","#3a4a24","#7a8a52","#ff9ad2","aurora",glow="#c8ffb0")),
])
C("boar", [
 ("sanglier","Sanglier",False,"yellow",2,"Ancêtre du cochon domestique ; comme lui, il sait flairer les truffes.",L("#4a3a2e","#2e241c","#6a5646","#d9cfb5","shaggy")),
 ("porc_corse","Porc Nustrale",False,"yellow",4,"Race corse semi-plein-air, proche du sanglier, élevée en liberté dans le maquis.",L("#2a2420","#16120f","#4a3e34","#d9cfb5","shaggy")),
 ("sanglier_pie","Sanglier pie",False,"red",1,"Robe tachée de blanc, rare chez le sanglier, issue de croisements anciens avec le porc.",L("#3a2e26","#241c16","#5a4a3e","#d9cfb5","patch",extra="#f0e8dc")),
 ("sanglier_runique","Sanglier Runique",True,"blue",1,"Variété fictive dont les soies dessinent des runes lumineuses.",L("#2a2a3a","#16161e","#44445a","#7ab8ff","stars",glow="#a8d0ff")),
])
C("mouflon", [
 ("mouflon_corse","Mouflon de Corse",False,"yellow",3,"Mouflon méditerranéen (Ovis gmelini musimon), aux cornes enroulées et à la selle claire.",L("#8a5a32","#5e3c20","#ae7a4a","#f0e8dc","points",extra="#f0e8dc")),
 ("mouflon_armenie","Mouflon d'Arménie",False,"red",1,"Population sauvage du Caucase et d'Iran, considérée comme l'ancêtre du mouton.",L("#a87a4a","#74542e","#c89a6a","#3a2a1a")),
 ("agrino","Agrino",False,"red",3,"Mouflon de Chypre, protégé et symbole de l'île, plus petit et plus clair.",L("#c8a070","#94744a","#e4c494","#f0e8dc")),
 ("mouflon_basalte","Mouflon Basalte",True,"blue",2,"Variété fictive aux cornes de pierre volcanique veinées de rouge.",L("#3a3434","#221e1e","#5a5252","#ff5a2a","aurora",glow="#ff9a6a")),
])
C("muskox", [
 ("boeuf_musque","Bœuf musqué",False,"red",1,"Ovibos moschatus de l'Arctique ; son sous-poil, le qiviut, est huit fois plus chaud que la laine.",L("#3a2a20","#221810","#5a4434","#d9cfb5","shaggy",extra="#6a5440")),
 ("boeuf_musque_wardi","Bœuf musqué du Groenland",False,"red",3,"Sous-espèce plus petite et plus claire, au dos marqué d'une selle pâle.",L("#5a4636","#3a2c20","#7a6450","#efe6d4","shaggy",extra="#c8b89a")),
 ("boeuf_blizzard","Bœuf Blizzard",True,"blue",3,"Variété fictive : une neige fine tombe sans fin de sa toison.",L("#e8f0f8","#a8b8cc","#ffffff","#4d91ff","shaggy",extra="#c8d8ec",glow="#d8ecff")),
])
C("moose", [
 ("elan_europe","Élan d'Europe",False,"red",2,"Le plus grand des cervidés ; une ferme de Kostroma, en Russie, trait des élans depuis 1963.",L("#4a3628","#2e2218","#6a5040","#d8c8a8")),
 ("elan_blanc","Élan blanc",False,"red",4,"Forme leucique rare observée notamment dans le Värmland, en Suède.",L("#f0ece4","#c8c0b2","#ffffff","#d8c8a8")),
 ("elan_brume","Élan Brume",True,"blue",4,"Variété fictive qui apparaît et disparaît dans un voile de brume.",L("#a8b8c8","#7888a0","#d8e4f0","#ffffff","spectral",glow="#e0ecff")),
])
C("rhea", [
 ("nandou_amerique","Nandou d'Amérique",False,"red",1,"Rhea americana, grand oiseau coureur des pampas ; ses plumes servent à faire des plumeaux.",L("#8a8478","#5e5a52","#b0aa9e","#3a3430","shaggy")),
 ("nandou_blanc","Nandou blanc",False,"red",3,"Forme leucique du nandou d'Amérique, aux yeux bleus.",L("#f4f2ee","#ccc8c0","#ffffff","#8aa8c8","shaggy")),
 ("nandou_darwin","Nandou de Darwin",False,"red",5,"Rhea pennata, plus petit, des hauts plateaux andins et de Patagonie, au plumage moucheté.",L("#9a8468","#6a5840","#bca488","#3a2a1a","speckle",extra="#f0e8dc")),
 ("nandou_saphir","Nandou Saphir",True,"blue",1,"Variété fictive au plumage bleu nuit pailleté.",L("#2a3a8a","#1a2458","#4a5ab0","#ffffff","stars",glow="#a8b8ff")),
])
C("vicuna", [
 ("vigogne","Vigogne",False,"red",3,"Vicugna vicugna des hauts plateaux andins ; sa fibre est la plus fine et la plus chère du monde.",L("#c8864a","#94602e","#e8aa6e","#f4ece0","points",extra="#f4ece0")),
 ("vigogne_australe","Vigogne australe",False,"red",5,"Sous-espèce du sud des Andes, plus grande, à la robe plus claire.",L("#d8a870","#a47c4a","#f0c898","#f4ece0","points",extra="#f4ece0")),
 ("vigogne_soleil","Vigogne Soleil",True,"blue",5,"Variété fictive dont la fibre semble tissée de lumière dorée.",L("#ffd84a","#e0a020","#fff4b0","#ff9a2a","glow",glow="#fff0a0")),
])
C("crocodile", [
 ("crocodile_nil","Crocodile du Nil",False,"red",2,"Crocodylus niloticus, élevé en ferme en Afrique australe ; les œufs sont incubés à part.",L("#5a6a3a","#3a4a24","#7a8a52","#e8c860")),
 ("crocodile_marin","Crocodile marin",False,"red",4,"Crocodylus porosus, le plus grand reptile vivant, élevé en Australie du Nord.",L("#6a6a4a","#46462e","#8a8a62","#e8c860","speckle",extra="#3a3a24")),
 ("crocodile_jade","Crocodile de Jade",True,"blue",2,"Variété fictive aux écailles de jade poli.",L("#3a9a6a","#226a48","#6ac898","#e8fff0","glow",glow="#8affc8")),
])
C("lumicorne", [
 ("lumicorne_aube","Lumicorne de l'Aube",True,"red",4,"Espèce fictive de biolab : équidé à corne de cristal, son crin brille faiblement.",L("#f4eef8","#c4b8d4","#ffffff","#ffb0d8","none",glow="#ffe0f0")),
 ("lumicorne_azur","Lumicorne Azur",True,"blue",2,"Variété fictive au crin bleu ciel qui flotte comme sous l'eau.",L("#bfe0f4","#80a8c8","#eaf6ff","#4d91ff","glow",glow="#bfe6ff")),
 ("lumicorne_astrale","Lumicorne Astrale",True,"purple",3,"Variété fictive légendaire : sa robe montre un ciel étoilé en mouvement.",L("#1a1a3a","#0e0e22","#2e2e5a","#ffe68a","stars",glow="#c8c0ff"),dict(secret=True,auction=False)),
])
C("nuagelle", [
 ("nuagelle_cumulus","Nuagelle Cumulus",True,"red",3,"Espèce fictive de biolab : mouton léger comme un nuage, qui flotte à un pas du sol.",L("#f4f8fc","#c4d0dc","#ffffff","#8ab8e8","wool",glow="#ffffff")),
 ("nuagelle_orage","Nuagelle d'Orage",True,"blue",3,"Variété fictive grise et lourde, traversée de petits éclairs.",L("#5a6478","#3a4254","#7a849a","#ffe84a","wool",glow="#fff8a0")),
 ("nuagelle_aurore","Nuagelle Aurore",True,"purple",1,"Variété fictive aux reflets roses et verts d'aurore polaire.",L("#f0d8f0","#c0a0c8","#ffffff","#7dffc4","aurora",glow="#ffd0f0")),
])
C("mycelien", [
 ("mycelien_morille","Mycélien Morille",True,"red",2,"Espèce fictive de biolab : champignon ambulant qui sème des fleurs de spores.",L("#a8805a","#74563a","#c8a07a","#f0e0c8","spots",extra="#5a3e28")),
 ("mycelien_lumineux","Mycélien Bioluminescent",True,"blue",1,"Variété fictive qui brille d'un vert doux dans le noir, comme certains champignons réels.",L("#3a4a3a","#222e22","#5a6a5a","#8affc8","glow",glow="#8affc8")),
 ("mycelien_roi","Roi Mycélien",True,"purple",4,"Variété fictive légendaire couronnée d'un chapeau rouge à pois d'or.",L("#d83a2a","#a0241a","#f06a4a","#ffd23a","spots",extra="#ffd23a",glow="#ffb080"),dict(secret=True,auction=False)),
])
# ── 0.11 content: 20 more species ──
C("swan", [
 ("cygne_tubercule","Cygne tuberculé",False,"yellow",2,"Le grand cygne blanc des parcs européens, au bec orange surmonté d'un tubercule noir.",L("#f4f4f0","#c8c8c0","#ffffff","#e8782a")),
 ("cygne_chanteur","Cygne chanteur",False,"yellow",4,"Cygne nordique au bec jaune et noir, connu pour son cri de trompette.",L("#f0f2f4","#c4c8cc","#ffffff","#e8c82a")),
 ("cygne_noir","Cygne noir",False,"red",2,"Cygne d'Australie au plumage noir et au bec rouge vif.",L("#1e1c22","#0e0c10","#3a3842","#d8282a")),
 ("cygne_cou_noir","Cygne à cou noir",False,"red",4,"Cygne d'Amérique du Sud au corps blanc, au cou noir et à la caroncule rouge.",L("#f4f4f0","#c8c8c0","#ffffff","#1e1c22","points",extra="#1e1c22")),
 ("cygne_opale","Cygne Opale",True,"blue",2,"Variété fictive dont les plumes ont les reflets laiteux d'une opale.",L("#e8f0ff","#a8b8d8","#ffffff","#ff9ad8","prism",glow="#e0f0ff")),
])
C("partridge", [
 ("perdrix_rouge","Perdrix rouge",False,"yellow",1,"Perdrix du sud-ouest de l'Europe, élevée pour la table et le repeuplement.",L("#a8886a","#74583e","#c8aa88","#d8382a","points",extra="#f4ece0")),
 ("perdrix_grise","Perdrix grise",False,"yellow",3,"Perdrix des plaines cultivées, au ventre marqué d'un fer à cheval brun.",L("#8a8478","#5e584e","#aaa498","#a8582a","speckle",extra="#5a3a24")),
 ("perdrix_choukar","Perdrix choukar",False,"red",1,"Perdrix des montagnes d'Asie, aux flancs barrés de noir et de roux.",L("#b8a88a","#86765a","#d8c8a8","#d8382a","woolpatch",extra="#2a2420")),
 ("perdrix_aurore","Perdrix Aurore",True,"blue",1,"Variété fictive au plumage rose et or comme un lever de soleil.",L("#f8c8b8","#d0907a","#fff0e8","#ffd23a","glow",glow="#ffe0c0")),
])
C("dove", [
 ("tourterelle_rieuse","Tourterelle rieuse",False,"yellow",1,"Tourterelle domestique crème, au demi-collier noir, élevée depuis l'Antiquité.",L("#e8d8c0","#bca88a","#f8eedc","#2a2420","points",extra="#2a2420")),
 ("tourterelle_blanche","Tourterelle blanche",False,"yellow",3,"Forme entièrement blanche de la tourterelle rieuse, lâchée lors des mariages.",L("#f8f6f2","#cfcbc4","#ffffff","#e88a8a")),
 ("tourterelle_diamant","Colombe diamant",False,"red",1,"Petite colombe australienne grise, aux ailes semées de points blancs.",L("#a8aab8","#7a7c8a","#c8cad8","#d8482a","stars")),
 ("tourterelle_saphir","Tourterelle Saphir",True,"blue",3,"Variété fictive d'un bleu profond, au chant cristallin.",L("#3a5aa8","#22387a","#6a8ad8","#ffffff","glow",glow="#a8c8ff")),
])
C("chinchilla", [
 ("chinchilla_gris","Chinchilla gris standard",False,"yellow",2,"Le chinchilla d'élevage d'origine, à la fourrure gris-bleu très dense.",L("#9aa0ac","#6a707c","#c4c8d2","#f4f4f4")),
 ("chinchilla_beige","Chinchilla beige",False,"yellow",4,"Mutation à fourrure beige rosé et aux oreilles roses.",L("#e0c8b0","#b49a80","#f4e4d2","#f0a0b0")),
 ("chinchilla_velours","Chinchilla velours noir",False,"red",2,"Mutation au dos noir velouté et au ventre blanc.",L("#3a3a42","#1e1e24","#5a5a64","#f4f4f4","patch",extra="#f4f4f4")),
 ("chinchilla_violet","Chinchilla violet",False,"red",5,"Mutation rare à la fourrure gris lilas, apparue en Afrique du Sud.",L("#a898b8","#7a6a8a","#c8bcd8","#f4f4f4")),
 ("chinchilla_givre","Chinchilla Givre",True,"blue",3,"Variété fictive dont la fourrure scintille comme du givre.",L("#e8f4ff","#a8c4e0","#ffffff","#59c8ff","glow",glow="#d8f0ff")),
])
C("mealworm", [
 ("ver_farine","Ver de farine",False,"yellow",1,"Larve du ténébrion meunier, élevée en bacs pour nourrir volailles et poissons.",L("#d8a860","#a47838","#f0c888","#6a4a24","speckle",extra="#8a6030")),
 ("ver_farine_geant","Ver de farine géant",False,"yellow",3,"Larve de Zophobas morio, trois fois plus longue que le ver de farine.",L("#c89a5a","#946a34","#e8ba7a","#3a2a1a","speckle",extra="#5a3a1e")),
 ("ver_farine_ambre","Ver Ambré",True,"blue",1,"Variété fictive translucide comme de l'ambre, où l'on devine une lueur.",L("#f0b040","#c07a18","#ffd880","#fff0a0","glow",glow="#ffd070")),
])
C("butterfly", [
 ("morpho_bleu","Morpho bleu",False,"yellow",3,"Grand papillon d'Amérique tropicale aux ailes bleu métallique ; élevé en fermes à papillons.",L("#2a7ae8","#1a4aa8","#6ab0ff","#1e1c22")),
 ("monarque","Monarque",False,"yellow",5,"Papillon orange veiné de noir, célèbre pour sa migration de 4000 km.",L("#e87a1a","#a84a10","#ffa848","#1e1c22","points",extra="#1e1c22")),
 ("ornithoptere","Ornithoptère",False,"red",3,"Papillon géant d'Asie, élevé en fermes à Papouasie, aux ailes vert émeraude.",L("#2ab06a","#1a7a48","#6ae0a0","#1e1c22","points",extra="#ffe84a")),
 ("papillon_nebula","Papillon Nébuleuse",True,"blue",4,"Variété fictive dont les ailes montrent une nébuleuse en mouvement.",L("#3a2a6a","#22183e","#6a4aa8","#ff9ad8","stars",glow="#c8a0ff")),
])
C("fallowdeer", [
 ("daim_commun","Daim commun",False,"yellow",2,"Cervidé élevé en parc pour sa viande, au pelage fauve tacheté de blanc en été.",L("#b8783a","#865222","#d8985a","#f4ece0","spots",extra="#f4ece0")),
 ("daim_menil","Daim ménil",False,"yellow",4,"Forme claire au pelage roux vif, très tachetée toute l'année.",L("#d0884a","#a0602a","#f0a86a","#ffffff","spots",extra="#ffffff")),
 ("daim_noir","Daim noir",False,"red",2,"Forme sombre presque noire, sans taches visibles.",L("#3a2e26","#221a14","#5a4a3e","#c8a878")),
 ("daim_blanc","Daim blanc",False,"red",4,"Forme blanche (non albinos), rare et recherchée dans les parcs.",L("#f4f0e8","#c8c0b0","#ffffff","#c8a878")),
 ("daim_spectral","Daim Spectral",True,"blue",3,"Variété fictive translucide, comme un daim fait de brume.",L("#d8e4f0","#9aaabc","#f4f8ff","#8affc8","spectral",glow="#d8fff0")),
])
C("bactrian", [
 ("bactriane","Chameau de Bactriane",False,"yellow",4,"Chameau à deux bosses des steppes d'Asie centrale, à l'épais duvet d'hiver.",L("#a8784a","#7a5430","#c8986a","#4a3424","shaggy")),
 ("bactriane_blanc","Bactriane blanc",False,"red",2,"Forme claire très prisée en Mongolie, au duvet crème.",L("#e8dcc4","#bcae94","#f8f0e0","#8a7058","shaggy")),
 ("bactriane_sauvage","Chameau sauvage",False,"red",4,"Camelus ferus, cousin sauvage du désert de Gobi, en danger critique.",L("#c89a68","#9a7048","#e0b888","#4a3424")),
 ("bactriane_dune","Chameau des Dunes d'Or",True,"blue",2,"Variété fictive dont le duvet brille comme le sable au soleil.",L("#f0c04a","#c8901a","#ffe08a","#fff4c0","glow",glow="#ffe8a0")),
])
C("mithun", [
 ("gayal","Gayal",False,"yellow",3,"Bovin domestique des collines du nord-est de l'Inde, noir aux bas de pattes blancs.",L("#2a2420","#16120e","#4a3e36","#f4f0e8","points",extra="#f4f0e8")),
 ("gayal_pie","Gayal pie",False,"yellow",5,"Gayal à robe pie noir et blanc, croisé avec le zébu.",L("#f0ece4","#c4bcae","#ffffff","#2a2420","patch",extra="#2a2420")),
 ("gaur","Gaur",False,"red",3,"Bos gaurus, le plus grand bovin sauvage, ancêtre du gayal.",L("#3a2a22","#22160e","#5a4434","#e8d8a0","points",extra="#e8d8a0")),
 ("gayal_obsidienne","Gayal Obsidienne",True,"blue",3,"Variété fictive au pelage noir vitreux qui reflète le ciel.",L("#1a1a2a","#0a0a14","#3a3a5a","#59c8ff","glow",glow="#80b0ff")),
])
C("peccary", [
 ("pecari_collier","Pécari à collier",False,"yellow",2,"Petit cochon sauvage d'Amérique, gris poivre et sel avec un collier clair.",L("#5a5248","#3a342c","#7a7266","#d8d0c0","points",extra="#d8d0c0")),
 ("pecari_levres","Pécari à lèvres blanches",False,"yellow",4,"Pécari des forêts tropicales, vivant en grands troupeaux, aux joues blanches.",L("#3a342e","#221e1a","#5a5248","#f4f0e8")),
 ("pecari_chaco","Pécari du Chaco",False,"red",3,"Le plus grand pécari, redécouvert vivant en 1975 alors qu'on le croyait éteint.",L("#6a5e50","#463c32","#8a7e6e","#e8dcc8","shaggy")),
 ("pecari_truffier","Pécari Truffier d'Or",True,"blue",1,"Variété fictive au groin doré qui flaire les truffes à cent mètres.",L("#c89a4a","#94702a","#e8c070","#ffe68a","glow",glow="#ffe090")),
])
C("eland", [
 ("eland_cap","Éland du Cap",False,"red",1,"La plus grande antilope, élevée en Russie et en Afrique pour son lait très riche.",L("#c8a070","#9a7448","#e4c090","#f4ece0","spots",extra="#f4ece0")),
 ("eland_geant","Éland de Derby",False,"red",4,"Éland géant d'Afrique centrale au cou noir et aux longues cornes spiralées.",L("#b07a48","#824e26","#d09a68","#1e1a16","points",extra="#1e1a16")),
 ("eland_ivoire","Éland d'Ivoire",True,"blue",3,"Variété fictive blanche aux cornes d'ivoire luisant.",L("#f4f0e4","#c8c0ac","#ffffff","#ffd23a","glow",glow="#fff0c0")),
])
C("guanaco", [
 ("guanaco_commun","Guanaco",False,"red",1,"Lama sauvage de Patagonie, ancêtre du lama, à la fibre fine et chaude.",L("#c8804a","#94582a","#e8a06a","#f4ece0","points",extra="#f4ece0")),
 ("guanaco_andin","Guanaco des Andes",False,"red",3,"Population des hauts plateaux, plus petite et plus foncée.",L("#9a5a30","#6a3a1a","#ba7a4a","#f0e4d0","points",extra="#f0e4d0")),
 ("guanaco_lunaire","Guanaco Lunaire",True,"blue",2,"Variété fictive argentée qui semble briller au clair de lune.",L("#d8dce8","#9aa0b4","#f4f6ff","#a8b8ff","glow",glow="#e0e8ff")),
])
C("cassowary", [
 ("casoar_sud","Casoar à casque",False,"red",2,"Grand oiseau coureur d'Australie et de Nouvelle-Guinée, au casque corné et au cou bleu.",L("#1e1c22","#0e0c10","#3a3842","#3a8ae8","points",extra="#d8282a")),
 ("casoar_unicaronculé","Casoar unicaronculé",False,"red",5,"Casoar de Nouvelle-Guinée à une seule caroncule dorée.",L("#22201e","#121010","#423e3a","#e8c82a","points",extra="#3a8ae8")),
 ("casoar_emeraude","Casoar Émeraude",True,"blue",4,"Variété fictive au plumage vert émeraude et au casque de cristal.",L("#1a6a4a","#0e4430","#3a9a6a","#a8fff0","glow",glow="#8affd0")),
])
C("iguana", [
 ("iguane_vert","Iguane vert",False,"yellow",5,"Grand lézard d'Amérique tropicale élevé en ferme au Costa Rica et au Panama.",L("#5aa84a","#3a7a30","#8ad070","#e8c860","spots",extra="#2a5a24")),
 ("iguane_rouge","Iguane rouge",False,"red",2,"Forme orangée à rouge, sélectionnée en captivité.",L("#d8683a","#a8441e","#f08a5a","#ffd23a","spots",extra="#8a2a14")),
 ("iguane_bleu","Iguane bleu",False,"red",5,"Cyclura lewisi des îles Caïmans, sauvé de l'extinction par l'élevage.",L("#5a8ac8","#3a5e94","#8ab0e8","#e8e0d0")),
 ("iguane_dragon","Iguane Dragon",True,"blue",4,"Variété fictive aux écailles de bronze, à la crête qui rougeoie.",L("#a8782a","#74501a","#d0a04a","#ff6a2a","glow",glow="#ffb060")),
])
C("paca", [
 ("paca_plaine","Paca de plaine",False,"yellow",3,"Gros rongeur d'Amérique tropicale, brun à rangées de taches blanches, élevé pour sa viande.",L("#8a5a32","#5e3a1e","#aa7a50","#f4ece0","spots",extra="#f4ece0")),
 ("paca_montagne","Paca des montagnes",False,"red",2,"Paca des Andes au pelage plus dense et plus sombre.",L("#5a3e28","#3a2616","#7a5a40","#e8dcc8","spots",extra="#e8dcc8")),
 ("paca_constellation","Paca Constellation",True,"blue",2,"Variété fictive dont les taches brillent comme des étoiles.",L("#2a2a4a","#16162e","#4a4a7a","#fff0a0","stars",glow="#e0e0ff")),
])
C("prismouche", [
 ("prismouche_vitrail","Prismouche Vitrail",True,"red",2,"Espèce fictive de biolab : grosse mouche aux ailes de vitrail qui butine des cristaux.",L("#3a8a8a","#225a5a","#6ab8b8","#ff9ad8","prism",glow="#f0e0ff")),
 ("prismouche_rubis","Prismouche Rubis",True,"red",5,"Variété fictive au corps rouge rubis et au nectar sucré comme un bonbon.",L("#c8283a","#8a1424","#e85a6a","#ffd0e0","glow",glow="#ffa0b0")),
 ("prismouche_arcenciel","Prismouche Arc-en-ciel",True,"blue",4,"Variété fictive qui laisse une traînée colorée en volant.",L("#f0e0ff","#b090d8","#ffffff","#7affc8","prism",glow="#ffe0ff")),
 ("prismouche_reine","Prismouche Reine",True,"purple",2,"Variété fictive légendaire : une seule reine suffit à illuminer le labo.",L("#ffd84a","#c89a1a","#fff4b0","#ff5ad1","prism",glow="#fff0a0"),dict(secret=True,auction=False)),
])
C("cristalisse", [
 ("cristalisse_quartz","Cristalisse Quartz",True,"red",3,"Espèce fictive de biolab : escargot dont la coquille pousse en cristal de quartz.",L("#e8e4f0","#b0a8c4","#ffffff","#a8c8ff","glow",glow="#e8f0ff")),
 ("cristalisse_amethyste","Cristalisse Améthyste",True,"blue",1,"Variété fictive à la coquille violette, qui chante quand on la frotte.",L("#a868d8","#7040a8","#d0a0ff","#f0e0ff","glow",glow="#e0c0ff")),
 ("cristalisse_diamant","Cristalisse Diamant",True,"blue",5,"Variété fictive à la coquille parfaitement transparente.",L("#f4fcff","#c0e0f0","#ffffff","#59c8ff","prism",glow="#ffffff")),
])
C("orageon", [
 ("orageon_gris","Orageon Gris",True,"red",3,"Espèce fictive de biolab : pigeon qui se charge d'électricité statique avant l'orage.",L("#6a7488","#46506a","#8a94aa","#ffe84a","speckle",extra="#ffe84a")),
 ("orageon_foudre","Orageon Foudre",True,"blue",2,"Variété fictive dont les plumes crépitent d'étincelles.",L("#2a3458","#161e38","#4a5888","#ffe84a","glow",glow="#fff8a0")),
 ("orageon_tempete","Orageon Tempête",True,"purple",3,"Variété fictive légendaire : un petit nuage d'orage le suit partout.",L("#3a3a5a","#1e1e34","#5a5a8a","#a8f0ff","aurora",glow="#c0f0ff"),dict(secret=True,auction=False)),
])
C("pyrolapin", [
 ("pyrolapin_tison","Pyrolapin Tison",True,"red",4,"Espèce fictive de biolab : lapin au duvet chaud comme une couverture de braises.",L("#c8582a","#8a3414","#f08a4a","#ffd23a","glow",glow="#ffb060")),
 ("pyrolapin_flamme","Pyrolapin Flamme",True,"blue",3,"Variété fictive aux oreilles qui ondulent comme des flammes.",L("#ff7a2a","#c84a10","#ffb060","#fff0a0","aurora",glow="#ffd080")),
 ("pyrolapin_phenix","Pyrolapin Phénix",True,"purple",4,"Variété fictive légendaire qui renaît de ses cendres à chaque mue.",L("#ffd84a","#e08a1a","#fff4b0","#ff3a2a","glow",glow="#fff0a0"),dict(secret=True,auction=False)),
])
C("lunacerf", [
 ("lunacerf_croissant","Lunacerf Croissant",True,"red",5,"Espèce fictive de biolab : cerf aux bois argentés qui suivent les phases de la lune.",L("#c8cce0","#9094b0","#eceeff","#e8ecff","crescent")),
 ("lunacerf_eclipse","Lunacerf Éclipse",True,"blue",4,"Variété fictive sombre, à l'auréole lumineuse autour des bois.",L("#1e1e2e","#0e0e18","#3a3a54","#ffd23a","glow",glow="#ffe8a0")),
 ("lunacerf_pleine_lune","Lunacerf Pleine Lune",True,"purple",5,"Variété fictive ultime : sa robe éclaire la nuit comme une pleine lune.",L("#f4f4ff","#c8c8e8","#ffffff","#a8b8ff","glow",glow="#ffffff"),dict(secret=True,auction=False)),
])
json.dump(dict(schemaVersion=1,varieties=V),open("data/varieties/varieties.json","w"),ensure_ascii=False,indent=1)
ranks=sorted(set(rk(x["tier"],x["stars"]) for x in V)); print(len(V), ranks==list(range(1,21)))
