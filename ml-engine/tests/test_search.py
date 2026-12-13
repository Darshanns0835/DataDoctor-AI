from test_train import data
from app.training import options,search

def test_search():
    c=dict(task='classification',target='renewed',models=['Tree'])
    assert len(options(data(),c)['top'])==3
    progress=[]
    result=search(data(),c,lambda i,n:progress.append((i,n)))
    assert len(result['board'])==4 and progress[-1]==(12,12)

def test_final():
    from app.training import finalize
    for i,(task,target) in enumerate([('classification','renewed'),('regression','sales')]):
        df=data(i)
        result=search(df,dict(task=task,target=target,models=['Linear']))
        _,report=finalize(df,result,0)
        assert 'test' in report and 'validation' in result['board'][0]
        print(task,report['test'])
        assert len(report['importance'])==2 and 'alternate' in report
