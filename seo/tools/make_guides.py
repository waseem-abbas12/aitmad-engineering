#!/usr/bin/env python3
"""Build guide pages from JSON files, then refresh the guides hub.
Usage: python3 seo/tools/make_guides.py seo/new/*.json      (build pages + hub)
       python3 seo/tools/make_guides.py --hub               (hub only)
JSON: {"slug","crumb","title"(<=65),"desc"(<=160),"intro","svc"(pages/<svc>.html),
       "sections":[{"h","answer","body":["paragraph",["bullet","bullet"]]}],"faqs":[["q","a"]]}
Gates (script refuses): >=450 words, >=3 sections, >=3 FAQs, no price figures, unique slug/title/desc."""
import re,json,html,sys,glob,os
B='https://aitmaadengineering.com/'; TODAY=__import__('datetime').date.today().isoformat()
E=html.escape; R=lambda p:open(p,encoding='utf-8').read()
def W(p,t): open(p,'w',encoding='utf-8').write(t)
TPL=R('guides/steel-roof-leakage-causes-repair.html')
MAIN=re.search(r'  <main>.*</main>',TPL,re.S).group(0)
CTA=re.findall(r'    <section class="section bg-blueprint" style="text-align: center;">.*?</section>',MAIN,re.S)[-1]
G0=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',TPL,re.S).group(1))['@graph'][0]
PRICE=re.compile(r'PKR|\bRs\.?\s?\d|\d\s?(lakh|crore)|per sq\.? ?ft\.? (price|cost|rate)',re.I)
def page(url,title,desc,main,graph):
    p=TPL.replace(MAIN,main)
    p=re.sub(r'<script type="application/ld\+json">.*?</script>',lambda m:'<script type="application/ld+json">\n'+json.dumps({'@context':'https://schema.org','@graph':graph},ensure_ascii=False,indent=2)+'\n  </script>',p,count=1,flags=re.S)
    p=re.sub(r'<title>.*?</title>',f'<title>{E(title)}</title>',p)
    p=re.sub(r'\s*<meta name="keywords"[^>]*>','',p)
    for k in ('name="description"','property="og:description"','name="twitter:description"'): p=re.sub(f'<meta {k} content="[^"]*">',f'<meta {k} content="{E(desc)}">',p)
    for k in ('property="og:title"','name="twitter:title"'): p=re.sub(f'<meta {k} content="[^"]*">',f'<meta {k} content="{E(title)}">',p)
    return p.replace(B+'guides/steel-roof-leakage-causes-repair.html',url)
def banner(crumb,title,intro,eyebrow='Engineering Guide'):
    return f'''  <main>
    <section class="page-banner bg-blueprint">
      <div class="container">
        <div class="breadcrumbs">
          <a href="/">Home</a>
          <span>/</span>
          <a href="../pages/services.html">Services</a>
          <span>/</span>
          <span class="text-copper-300">{E(crumb)}</span>
        </div>
        <span class="eyebrow" style="color: var(--copper-300);">{eyebrow}</span>
        <h1 class="text-ivory" style="margin-bottom: 16px;">{E(title)}</h1>
        <p class="text-steel-light" style="max-width: 720px; font-size: 1.12rem;">{E(intro)}</p>
      </div>
    </section>

    <section class="section bg-ivory">
      <div class="container" style="max-width: 960px;">
'''
def bump(sm,loc):
    return re.sub(r'(<loc>'+re.escape(loc)+r'</loc>\s*<lastmod>)[^<]*',r'\g<1>'+TODAY,sm)
def add_sitemap(sm,url):
    if url in sm: return bump(sm,url)
    return sm.replace('</urlset>',f'  <url>\n    <loc>{url}</loc>\n    <lastmod>{TODAY}</lastmod>\n  </url>\n</urlset>')
def meta(f):
    t=R(f); return re.search(r'<title>(.*?)</title>',t,re.S).group(1),re.search(r'name="description" content="([^"]*)"',t).group(1)
def build(d):
    s=d['slug']; assert re.fullmatch(r'[a-z0-9-]+',s),s
    f=f'guides/{s}.html'; assert not os.path.exists(f),'exists '+f
    title,desc=d['title'],d['desc']; assert len(title)<=65 and len(desc)<=160,'title/desc length'
    assert len(d['sections'])>=3 and len(d['faqs'])>=3,'need >=3 sections and >=3 faqs'
    assert os.path.exists(f"pages/{d['svc']}.html"),'svc'
    others=[meta(x) for x in glob.glob('guides/*.html') if x!='guides/index.html']
    assert all(title!=t and desc!=ds for t,ds in others),'duplicate title/desc'
    txt=' '.join([d['intro']]+[x['h']+' '+x['answer']+' '+' '.join(' '.join(b) if isinstance(b,list) else b for b in x['body']) for x in d['sections']]+[q+' '+a for q,a in d['faqs']])
    assert len(txt.split())>=450,'thin: %d words'%len(txt.split()); assert not PRICE.search(txt),'price figure found'
    url=B+f; body=''
    for x in d['sections']:
        body+=f'        <article style="margin-bottom: 56px;">\n          <h2>{E(x["h"])}</h2>\n          <div class="aeo-answer-box">\n            <p>{E(x["answer"])}</p>\n          </div>\n'
        for b in x['body']: body+=('          <ul>\n'+''.join(f'            <li>{E(i)}</li>\n' for i in b)+'          </ul>\n') if isinstance(b,list) else f'          <p>{E(b)}</p>\n'
        body+='        </article>\n'
    body+='        <article style="margin-bottom: 56px;">\n          <h2>Frequently Asked Questions</h2>\n'+''.join(f'          <h3>{E(q)}</h3>\n          <p>{E(a)}</p>\n' for q,a in d['faqs'])
    rel=d.get('related',[]); assert len(rel)>=3 and all(os.path.exists(f'guides/{r[0]}.html') for r in rel),'need >=3 valid related guides'
    body+='          <p>Related guides: '+', '.join(f'<a href="{r[0]}.html">{E(r[1])}</a>' for r in rel)+'.</p>\n'
    body+=f'          <p>Related: <a href="../pages/{d["svc"]}.html">our service page</a>, <a href="index.html">all engineering guides</a> and <a href="../pages/contact.html">request a quotation</a>.</p>\n        </article>\n'
    main=banner(d['crumb'],title,d['intro'])+body+'      </div>\n    </section>\n\n'+CTA+'\n  </main>'
    graph=[G0,{'@type':'Article','@id':url+'#article','mainEntityOfPage':url,'headline':title,'description':desc,'author':{'@id':B+'#business'},'publisher':{'@id':B+'#business'},'datePublished':TODAY,'dateModified':TODAY,'image':B+'assets/projects/project-1.webp'},
      {'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':i+1,'name':n,'item':u} for i,(n,u) in enumerate([('Home',B),('Guides',B+'guides/index.html'),(d['crumb'],url)])]},
      {'@type':'FAQPage','mainEntity':[{'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}} for q,a in d['faqs']]}]
    W(f,page(url,title,desc,main,graph))
    W('sitemap.xml',add_sitemap(R('sitemap.xml'),url))
    W('llms.txt',R('llms.txt').rstrip('\n')+f'\n- [{title}]({url}): {desc}\n')
    open('seo/log.md','a',encoding='utf-8').write(f'{TODAY} | new guide | {url}\n'); print('built',f)
def hub():
    items=sorted((meta(x)+(x,) for x in glob.glob('guides/*.html') if x!='guides/index.html'),key=lambda i:i[0].lower())
    url=B+'guides/index.html'; title='Steel Building Guides for Pakistan | Aitmaad'; desc='Engineering guides on PEB steel buildings, roofing, foundations, warehouses, factories and sheds for buyers in Pakistan.'
    body='        <article style="margin-bottom: 56px;">\n          <h2>All engineering guides</h2>\n          <div class="aeo-answer-box"><p>Plain-language guides from Aitmaad Engineering on planning, designing and maintaining steel buildings in Pakistan.</p></div>\n          <ul>\n'+''.join(f'            <li><a href="{os.path.basename(f)}">{t}</a>: {d}</li>\n' for t,d,f in items)+'          </ul>\n        </article>\n'
    main=banner('Guides','Steel Building Guides for Pakistan','Answers to common questions about steel buildings, from first quotation to maintenance.','Guides')+body+'      </div>\n    </section>\n\n'+CTA+'\n  </main>'
    graph=[G0,{'@type':'CollectionPage','@id':url+'#page','url':url,'name':title,'description':desc,'isPartOf':{'@id':B+'#business'}},
      {'@type':'BreadcrumbList','itemListElement':[{'@type':'ListItem','position':i+1,'name':n,'item':u} for i,(n,u) in enumerate([('Home',B),('Guides',url)])]}]
    W('guides/index.html',page(url,title,desc,main,graph)); sm=add_sitemap(R('sitemap.xml'),url); W('sitemap.xml',sm)
    s=R('pages/services.html')
    if 'guides/index.html' not in s and '  </main>' in s:
        W('pages/services.html',s.replace('  </main>','    <section class="section bg-ivory">\n      <div class="container"><p>Read our <a href="../guides/index.html">steel building guides</a>.</p></div>\n    </section>\n  </main>',1)); W('sitemap.xml',bump(R('sitemap.xml'),B+'pages/services.html'))
    print('hub',len(items),'guides')
if __name__=='__main__':
    a=sys.argv[1:]
    for f in [x for x in a if x!='--hub']:
        d=json.load(open(f,encoding='utf-8')); build(d); os.rename(f,f.replace('seo/new/','seo/new/done-')) if f.startswith('seo/new/') else None
    hub()
