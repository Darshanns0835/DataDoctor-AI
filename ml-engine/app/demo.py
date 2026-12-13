import numpy as np
import pandas as pd

def sample(seed):
    if seed not in range(5):raise ValueError()
    rng=np.random.default_rng(seed)
    x=rng.normal(50,12,159)
    y=x*2+rng.normal(0,12,len(x))
    frame=pd.DataFrame({'visits':x,'region':rng.choice(['West','East','North'],159),
                        'renewed' if seed%2==0 else 'sales':(y>100).astype(int) if seed%2==0 else y.round(1)})
    frame.loc[1,'visits']=np.nan
    frame.loc[2,'region']=' west '
    frame.loc[3,'visits']=500
    frame.loc[159]=frame.loc[0]
    return dict(csv=frame.to_csv(index=False),manifest='Row 2 missing visits, 3 inconsistent region, 4 extreme visits, 160 repeats row 1.')
