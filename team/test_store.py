from store import workspace
import unittest,json,tempfile,io

class Test(unittest.TestCase):
 def test_protocol(self):
    with tempfile.TemporaryDirectory() as root:
        path=root+'/orders.db'
        roles={'a':'editor','b':'reviewer','c':'reader'}
        host='https://studio.example.invalid'
        app=workspace(path,roles,host)
        project=dict(name='Sales',number='42',buyer='B',seller='A',rows='Item;1;2',message='order-confirmed')
        def send(user,rev,action,status=200,origin=host):
            data=json.dumps(dict(project=project,name='Sales',rev=rev,action=action)).encode()
            env={'REMOTE_USER':user,'REQUEST_METHOD':'POST','CONTENT_TYPE':'application/json','CONTENT_LENGTH':str(len(data)),
                'HTTP_X_ADOC':'studio','HTTP_ORIGIN':origin,'wsgi.input':io.BytesIO(data)}
            result=app(env,lambda code,h:self.assertEqual(int(code[:3]),status))
            return json.loads(result[0])
        send('unknown',0,'save',403)
        send('c',0,'save',403)
        send('a',0,'save',403,'https://different.invalid')
        send('a',0,'save')
        send('a',0,'save',409)
        send('a',1,'submit')
        roles['a']='reviewer'
        send('a',2,'approve',403)
        self.assertEqual(send('b',2,'approve')['status'],'approved')
        app=workspace(path,roles,host)
        self.assertEqual(send('c',3,'get'),project)
        send('b',3,'reject',403)

 def test_refusals(self):
    with tempfile.TemporaryDirectory() as root:
        host='https://studio.example.invalid'
        app=workspace(root+'/orders.db',{'a':'editor','b':'reviewer','c':'reader'},host)
        def call(user,body,status,**env):
            data=body if isinstance(body,bytes) else json.dumps(body).encode()
            env={'REMOTE_USER':user,'REQUEST_METHOD':'POST','CONTENT_TYPE':'application/json','CONTENT_LENGTH':str(len(data)),
                'HTTP_X_ADOC':'studio','HTTP_ORIGIN':host,'wsgi.input':io.BytesIO(data),**env}
            seen=[]
            result=json.loads(app(env,lambda code,h:seen.append(code))[0])
            self.assertEqual(int(seen[0][:3]),status)
            return result
        project=dict(name='Sales',number='42',buyer='B',seller='A',rows='Item;1;2',message='order-confirmed')
        save=dict(name='Sales',rev=0,action='save',project=project)
        call('a',b'{',400)
        call('a',b'[]',400)
        call('a',b'x'*250001,413)
        call('a',save,405,REQUEST_METHOD='PUT')
        call('a',save,400,CONTENT_TYPE='text/plain')
        call('a',save,403,HTTP_X_ADOC='')
        call('a',{**save,'project':{**project,'name':'Other'}},400)
        call('a',{**save,'project':{**project,'number':'4 2'}},400)
        # NaN is accepted by json.loads, but could not be sent back to the editor.
        call('a',{**save,'project':{**project,'snapshots':float('nan')}},400)
        # 1e999 is JSON, but becomes Infinity: the revision was stored and could not be opened.
        call('a',json.dumps({**save,'project':{**project,'total':0}}).replace('"total": 0','"total": 1e999').encode(),400)
        self.assertEqual(call('c',b'',200,REQUEST_METHOD='GET')['history'],[])
        call('a',save,200)
        call('b',dict(name='Sales',rev=1,action='approve'),403)
        call('a',dict(name='Sales',rev=1,action='submit'),200)
        self.assertEqual(call('b',dict(name='Sales',rev=2,action='reject'),200)['status'],'rejected')
        call('a',dict(name='Sales',rev=3,action='submit'),403)
        call('c',dict(name='Sales',rev=9,action='get'),404)
        history=call('c',b'',200,REQUEST_METHOD='GET')['history']
        self.assertEqual([(row['rev'],row['status'],row['actor'],row['author']) for row in history],
            [(3,'rejected','b','a'),(2,'review','a','a'),(1,'draft','a','a')])
