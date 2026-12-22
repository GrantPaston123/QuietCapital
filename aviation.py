"""Regional aggregate samples only. ADSB.lol data is available under ODbL 1.0."""
import json,datetime as dt,subprocess,pathlib,time,xml.etree.ElementTree as ET
regions={'NYC':['New York',40.85,-74.06],'BOS':['Boston',42.47,-71.29],'CHI':['Chicago',42.11,-87.90],'DAL':['Dallas',32.97,-96.84],'AUS':['Austin',30.20,-97.67],'LAX':['Los Angeles',34.21,-118.49],'SFO':['Bay Area',37.51,-122.25],'MIA':['Miami',25.91,-80.28]}
jets=set('C25A C25B C25C C25M C500 C501 C510 C525 C550 C551 C560 C56X C650 C680 C68A C700 C750 CL30 CL35 CL60 GA5C GA6C GA7C GL5T GL7T GLEX GLF2 GLF3 GLF4 GLF5 GLF6 FA10 FA20 FA50 FA7X FA8X F2TH F900 E50P E55P E545 E550 E35L E135 H25A H25B H25C HA4T HDJT LJ31 LJ35 LJ40 LJ45 LJ55 LJ60 LJ70 LJ75 PC24 PRM1 BE40'.split())-{'E135'}
path=pathlib.Path('airports.json')
data=json.loads(path.read_text()) if path.exists() else {'regions':{},'delays':[]}
now=int(time.time())
def get(url):
    return subprocess.check_output(['curl','-fsSL','--max-time','15','--compressed','--max-filesize','3000000',url])
def reduce_response(d):
    epoch=int(d['now'])
    if epoch>1e11:epoch//=1000
    if abs(now-epoch)>900:raise ValueError('outdated observation')
    # No identifiers, individual positions, airlines, owners or routes retained.
    ac=[a for a in d['ac'] if a.get('seen_pos',999)<=60 and isinstance(a.get('alt_baro'),(int,float)) and 0<a['alt_baro']<12000 and a.get('gs',0)>40 and not a.get('dbFlags',0)&1]
    return [epoch,len(ac),sum(a.get('t') in jets for a in ac)]
def main():
    ok=0
    for k,(name,lat,lon) in regions.items():
        try:
            time.sleep(1.1)
            row=reduce_response(json.loads(get(f'https://api.adsb.lol/v2/point/{lat}/{lon}/10')))
            r=data['regions'].setdefault(k,{'name':name,'samples':[]})
            if not r['samples'] or row[0]>r['samples'][-1][0]:
                r['samples']=(r['samples']+[row])[-192:]
            print(k,row,flush=True);ok+=1
        except Exception as e:print(k,e)
    try:
        xml=ET.fromstring(get('https://nasstatus.faa.gov/api/airport-status-information'))
        delays=[]
        for group in xml.findall('Delay_type'):
            for x in group.iter():
                if x.findtext('ARPT'):
                    delays.append([x.findtext('ARPT'),group.findtext('Name',''),x.findtext('Reason','')[:100],x.findtext('Avg') or x.findtext('Arrival_Departure/Max','')])
        data.update(delays=delays,updated=xml.findtext('Update_Time'))
    except Exception as e:print(e)
    if not ok:raise ValueError('No fresh regional observations')
    data['license']='ADSB.lol · ODbL 1.0'
    path.write_text(json.dumps(data,separators=(',',':')))
if __name__=='__main__':main()
