"""WSGI endpoint for one private workspace. Authentication belongs to the hosting server."""
import json,math,re,sqlite3
from contextlib import closing

class Rejected(Exception):
    pass

def require(condition,status='400 Bad Request'):
    if not condition:raise Rejected(status)

def refuse(constant):
    # NaN and Infinity are not JSON; stored, they could not be sent back.
    raise ValueError(constant)

def finite(text):
    # 1e999 is JSON, but Python reads it as Infinity.
    number=float(text)
    if not math.isfinite(number):raise ValueError(text)
    return number

def workspace(path,roles,origin):
    with closing(sqlite3.connect(path)) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS revision(
          name TEXT, rev INTEGER, status TEXT, author TEXT, actor TEXT, payload TEXT,
          recorded TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(name,rev))""")
    def handle(env):
        actor=env.get('REMOTE_USER')
        role=roles.get(actor)
        require(actor and role in ('editor','reviewer','reader'),'403 Forbidden')
        with closing(sqlite3.connect(path,timeout=10)) as db:
            db.row_factory=sqlite3.Row
            if env.get('REQUEST_METHOD')=='GET':
                history=db.execute("""SELECT name,rev,status,actor,author,recorded FROM revision
                    ORDER BY rowid DESC LIMIT 200""")
                return dict(user=actor,role=role,history=[dict(row) for row in history])
            require(env.get('REQUEST_METHOD')=='POST','405 Method Not Allowed')
            require(env.get('HTTP_ORIGIN')==origin and env.get('HTTP_X_ADOC')=='studio','403 Forbidden')
            require(env.get('CONTENT_TYPE')=='application/json')
            size=int(env.get('CONTENT_LENGTH') or 0)
            require(0<size<=250000,'413 Content Too Large')
            request=json.loads(env['wsgi.input'].read(size),parse_constant=refuse,parse_float=finite)
            require(isinstance(request,dict))
            name=request.get('name')
            rev=request.get('rev')
            action=request.get('action')
            require(isinstance(name,str) and 0<len(name)<=80 and name==name.strip())
            require(type(rev)==int and 0<=rev<2147483647)
            if action=='get':
                row=db.execute('SELECT payload FROM revision WHERE name=? AND rev=?',(name,rev)).fetchone()
                require(row,'404 Not Found')
                return json.loads(row['payload'])
            with db:
                db.execute('BEGIN IMMEDIATE')
                prior=db.execute('SELECT * FROM revision WHERE name=? ORDER BY rev DESC LIMIT 1',(name,)).fetchone()
                require((prior['rev'] if prior else 0)==rev,'409 Conflict')
                if action=='save':
                    require(role=='editor','403 Forbidden')
                    project=request.get('project')
                    require(isinstance(project,dict) and project.get('name')==name)
                    for key in ('seller','buyer','number','message','rows'):
                        require(isinstance(project.get(key),str) and 0<len(project[key])<5000)
                    require(re.fullmatch(r'[-A-Za-z0-9._]{1,32}',project['number']))
                    require(len(project['rows'].splitlines())<=30)
                    state,author,payload='draft',actor,json.dumps(project,ensure_ascii=False)
                else:
                    require(prior,'404 Not Found')
                    author,payload=prior['author'],prior['payload']
                    if action=='submit':
                        require(role=='editor' and actor==author and prior['status']=='draft','403 Forbidden')
                        state='review'
                    else:
                        require(action in ('approve','reject'))
                        require(role=='reviewer' and actor!=author and prior['status']=='review','403 Forbidden')
                        state='approved' if action=='approve' else 'rejected'
                db.execute('INSERT INTO revision(name,rev,status,author,actor,payload) VALUES(?,?,?,?,?,?)',
                           (name,rev+1,state,author,actor,payload))
                return dict(name=name,rev=rev+1,status=state)
    def app(env,start):
        try:result=handle(env);status='200 OK'
        except Rejected as e:status=str(e);result={'error':status}
        # another request, or a backup, holds the database for longer than the timeout
        except sqlite3.OperationalError:status='503 Service Unavailable';result={'error':status}
        except (ValueError,TypeError,OverflowError,RecursionError):status='400 Bad Request';result={'error':status}
        start(status,[('Content-Type','application/json'),('Cache-Control','no-store'),('X-Content-Type-Options','nosniff')])
        return [json.dumps(result,allow_nan=False).encode()]
    return app
