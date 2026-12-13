from app.training import split,prepare
from app.demo import sample
import io,pandas as pd

def data(i=0):
    return pd.read_csv(io.StringIO(sample(i)['csv']))

def test_no_leak():
    df=data()
    df.loc[5,'renewed']=None
    x,y,train,test,folds=split(df,dict(target='renewed',task='classification'))
    assert 5 not in x.index
    assert (0 in x.index[train])==(159 in x.index[train])
    for a,b in folds:
        assert not set(a)&set(b)
        assert not set(a)&set(test)
        prep=prepare(x.iloc[a],{})
        prep.fit(x.iloc[a],y.iloc[a])
        assert prep[0].named_transformers_['num'][0].statistics_[0]==x.iloc[a].visits.median()
