from app.demo import sample
from app.service import run

def test_demo():
    for i in range(5):
        data=sample(i)['csv'].encode()
        d=run('inspect',data,dict(name='demo.csv'),[])
        assert d['duplicates']==1 and d['missing']==1 and d['count']==160
        assert sum(x['count'] for x in d['charts'][1])==160
