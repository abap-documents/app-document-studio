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
