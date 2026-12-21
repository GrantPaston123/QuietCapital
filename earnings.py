"""Comparable fiscal periods from the same annual or quarterly SEC filing."""
import datetime as dt
def trend(tags,end):
    by={}
    date=dt.date.fromisoformat
    for tag in ['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet','NetIncomeLoss','OperatingIncomeLoss','NetCashProvidedByUsedInOperatingActivities','PaymentsToAcquirePropertyPlantAndEquipment','PaymentsForRepurchaseOfCommonStock']:
        for x in tags.get(tag,{}).get('units',{}).get('USD',[]):
            if x['form'] not in ('10-Q','10-K') or 'start' not in x or not 0<=(date(end)-date(x['end'])).days<=380:continue
            days=(date(x['end'])-date(x['start'])).days+1
            if not 76<=days<=380:continue
            k=(x['filed'],x['accn'],x['form'],x['start'],x['end'],days)
            by.setdefault(k,{})[tag]=x['val']
    sales=['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet']
    def pair(key,duration):
        for k in sorted(by,reverse=True):
            if k[4]!=end or not duration(k) or key not in by[k]:continue
            for j in by:
                if j[:3]!=k[:3] or not 350<=(date(end)-date(j[4])).days<=380 or abs(j[-1]-k[-1])>8 or key not in by[j]:continue
                return k,j
    def values(k,j,key):
        if key in by[k] and key in by[j]:return [round(by[i][key]/1e6,5) for i in [k,j]]
    out={}
    for tag in sales:
        p=pair(tag,lambda k:k[-1]<=105 if k[2]=='10-Q' else k[-1]>=350)
        if not p:continue
        k,j=p
        if min(by[i][tag] for i in p)<=0:continue
        out.update(sales=values(k,j,tag),income=values(k,j,'NetIncomeLoss'),op=values(k,j,'OperatingIncomeLoss'),form=k[2],acc=k[1],prior=j[4],days=k[-1])
        break
    cfo='NetCashProvidedByUsedInOperatingActivities'
    p=pair(cfo,lambda k:k[-1]>=350 if k[2]=='10-K' else k[-1]<320)
    if p:
        k,j=p
        out.update(cashAcc=k[1],cfo=values(k,j,cfo),capex=values(k,j,'PaymentsToAcquirePropertyPlantAndEquipment'),buybacks=values(k,j,'PaymentsForRepurchaseOfCommonStock'),cashDays=k[-1],cashPrior=j[4])
    return out
