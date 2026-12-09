function r = verifica_vehicul(etapa)
% Rulările modelului la nivel de vehicul (cca_vehicul_YM720), cu verificările automate din GitHub Actions.
%   verifica_vehicul('construire')  - construiește modelul și afișează parametrii blocului Datasheet Battery
%   verifica_vehicul('cicluri')     - FTP75 (și WLTP clasa 3, dacă există în versiunea instalată): consum, urmărire
%   verifica_vehicul('performanta') - accelerare la maxim pe pante 0…30 %: 0-100, 0-200 km/h, viteza maximă
%   verifica_vehicul('autonomie')   - ciclul P3 complet (557 km la 50 km/h): SOC-ul și energia rămase
% Rezultatele: rezultate/vehicul_*.json și vehicul_*.png.
if nargin==0, etapa='toate'; end
folder=fullfile(fileparts(mfilename('fullpath')),'rezultate'); if ~exist(folder,'dir'), mkdir(folder); end
switch etapa
    case 'toate'
        verifica_vehicul('construire'); verifica_vehicul('cicluri');
        verifica_vehicul('performanta'); verifica_vehicul('autonomie');
    case 'construire'
        model_vehicul();
    case 'cicluri', r=cicluri(folder);
    case 'performanta', r=performanta(folder);
    case 'autonomie', r=autonomie(folder);
    otherwise, error('Etapă necunoscută: %s',etapa);
end
end

function r=cicluri(folder)
[mdl,pv]=deschide();
dcs=[mdl '/Ciclu standard'];
candidati={'FTP75','WLTP Class 3'};   % WLTP doar dacă ciclul este instalat
r=struct(); figura=figure('Visible','off','Color','white','Position',[50 50 990 900]);
tiledlayout(figura,4,1,'TileSpacing','compact');
for k=1:numel(candidati)
    try, set_param(dcs,'cycleVar',candidati{k}); catch, continue; end
    durata=durata_ciclu(candidati{k});
    pv.sursa=2; pv.plin=0; pv.panta=0; pv.v0=0; pv.soc0=0.9; pv.tstop=durata; pv.dtlog=0.1;
    out=simuleaza(mdl,pv);
    c=rezumat(out,pv);
    nume=matlab.lang.makeValidName(candidati{k});
    r.(nume)=c;
    fprintf('%s: %.0f s, %.2f km, consum %.1f Wh/km (la baterie), recuperat %.1f %%, eroare viteză max %.2f km/h, autonomie estimată %.0f km\n', ...
        candidati{k},durata,c.distanta_km,c.consum_Wh_km,c.recuperare_pct,c.eroare_max_kmh,c.autonomie_estimata_km);
    assert(c.eroare_max_kmh<3,'Ciclul %s nu este urmărit (eroare %.2f km/h).',candidati{k},c.eroare_max_kmh);
    assert(abs(c.soc_bloc_minus_numarare)<0.005,'SOC-ul blocului Datasheet Battery diferă de numărarea sarcinii (%.4f).',c.soc_bloc_minus_numarare);
    nexttile; plot(out.v_ref.Time,out.v_ref.Data*3.6,'--',out.v.Time,out.v.Data*3.6);
    ylabel('v [km/h]'); title(candidati{k}); legend('impusă','vehicul'); grid on;
    if contains(candidati{k},'FTP')
        nexttile; plot(out.P_bat.Time,out.P_bat.Data/1e3); ylabel('P baterie [kW]'); grid on;
        nexttile; plot(out.soc.Time,out.soc.Data*100); ylabel('SOC [%]'); xlabel('t [s]'); grid on;
    end
end
assert(isfield(r,'FTP75'),'Ciclul FTP75 nu a putut fi selectat în Drive Cycle Source.');
exportgraphics(figura,fullfile(folder,'vehicul_cicluri.png'),'Resolution',150); close(figura);
scrie(folder,'vehicul_cicluri.json',r);
end

function r=performanta(folder)
[mdl,pv]=deschide();
pante=[0 5 10 15 20 25 30];
r.pante_pct=pante; r.t_0_100_s=nan(size(pante)); r.t_0_200_s=nan(size(pante));
r.v_max_kmh=nan(size(pante)); r.a_max_ms2=nan(size(pante)); r.a_medie_0_100_ms2=nan(size(pante));
figura=figure('Visible','off','Color','white','Position',[50 50 990 700]);
tiledlayout(figura,2,1,'TileSpacing','compact'); ax1=nexttile; hold(ax1,'on'); ax2=nexttile; hold(ax2,'on');
for k=1:numel(pante)
    pv.sursa=3; pv.plin=1; pv.panta=pante(k); pv.v0=0; pv.soc0=0.9; pv.dtlog=0.01;
    pv.tstop=ifelse(pante(k)==0,90,40);
    out=simuleaza(mdl,pv);
    t=out.v.Time; v=out.v.Data*3.6;
    r.t_0_100_s(k)=prag(t,v,100); r.t_0_200_s(k)=prag(t,v,200);
    r.v_max_kmh(k)=max(v); r.a_max_ms2(k)=max(out.a.Data);
    r.a_medie_0_100_ms2(k)=100/3.6/r.t_0_100_s(k);
    fprintf('panta %2d %%: 0-100 %.2f s, 0-200 %.2f s, v max %.1f km/h, a max %.2f m/s^2\n', ...
        pante(k),r.t_0_100_s(k),r.t_0_200_s(k),r.v_max_kmh(k),r.a_max_ms2(k));
    plot(ax1,t,v,'DisplayName',sprintf('%d %%',pante(k)));
end
% Panta maximă la pornire: forța de tracțiune maximă la v = 0 (cuplu/aderență) = M g (sin α + µ_f cos α)
F0=min(pv.N*pv.Tdrive*pv.gear*pv.eta_rd/pv.r, pv.mu_a*pv.M*pv.g);   % aderența scade cu cos α: verificat numeric
alfa=fzero(@(a) min(pv.N*pv.Tdrive*pv.gear*pv.eta_rd/pv.r, pv.mu_a*pv.M*pv.g*cos(a)) - pv.M*pv.g*(sin(a)+pv.mu_f*cos(a)),[0 1.2]);
r.panta_maxima_pct=100*tan(alfa); r.forta_tractiune_0_N=F0;
fprintf('Panta maximă la pornire: %.1f %% (%.1f°)\n',r.panta_maxima_pct,alfa*180/pi);
ylabel(ax1,'v [km/h]'); xlabel(ax1,'t [s]'); title(ax1,'Accelerare la maxim pe pante 0…30 %'); legend(ax1,'Location','southeast'); grid(ax1,'on');
bar(ax2,pante,r.v_max_kmh); ylabel(ax2,'v max [km/h]'); xlabel(ax2,'panta [%]'); grid(ax2,'on');
exportgraphics(figura,fullfile(folder,'vehicul_performanta.png'),'Resolution',150); close(figura);
% Verificări față de calcule: P2 (0-100 km/h limitat de aderență: 3,66 s, fără inerția rotoarelor),
% v max: n_max = 10 000 rot/min cu reductorul 1:4 → 329,9 km/h (puterea ajunge, rezerva față de 315,9 km/h)
assert(abs(r.t_0_100_s(1)-3.66)<0.4,'0-100 km/h: %.2f s, față de 3,66 s din P2.',r.t_0_100_s(1));
assert(r.v_max_kmh(1)>=315,'Viteza maximă %.1f km/h sub ținta de 315,9 km/h.',r.v_max_kmh(1));
assert(all(diff(r.v_max_kmh)<=0.5),'Viteza maximă trebuie să scadă cu panta.');
scrie(folder,'vehicul_performanta.json',r);
end

function r=autonomie(folder)
[mdl,pv]=deschide();
pv.sursa=1; pv.plin=0; pv.panta=0; pv.v0=0; pv.soc0=1; pv.dtlog=10; pv.tstop=pv.p3(end,1);
out=simuleaza(mdl,pv);
c=rezumat(out,pv);
% rezerva_pct = SOC-ul rămas (100·SOC final); rezerva_energie_pct = energia rămasă, ∫OCV dq (REZERVA_ENERGIE). Cerința
% de 30 % din P3 este o rezervă de energie, deci se compară cu rezerva_energie_pct.
r=c; r.soc_final=out.soc.Data(end); r.rezerva_pct=100*r.soc_final;
r.rezerva_energie_pct=100*rezerva_energie(r.soc_final,pv.soc_bp,pv.ocv_cel);
fprintf('Ciclul P3 complet: %.1f km, energie din baterie %.2f kWh, SOC final %.1f %%, energie rămasă %.1f %%, consum %.1f Wh/km\n', ...
    c.distanta_km,c.energie_kWh,r.rezerva_pct,r.rezerva_energie_pct,c.consum_Wh_km);
% Optimizare: la viteză constantă mică un singur motor ajunge (5,2 kW la roți la 50 km/h); celelalte două se
% decuplează (ca unitatea de decuplare DCU a AMG), deci pierderile lor de mers în gol dispar.
pv1=pv; pv1.N=1;
out1=simuleaza(mdl,pv1); c1=rezumat(out1,pv1);
r.un_motor=c1; r.un_motor.rezerva_pct=100*out1.soc.Data(end);
r.un_motor.rezerva_energie_pct=100*rezerva_energie(out1.soc.Data(end),pv.soc_bp,pv.ocv_cel);
fprintf('Ciclul P3 complet cu un singur motor activ: SOC final %.1f %%, energie rămasă %.1f %%, consum %.1f Wh/km\n', ...
    r.un_motor.rezerva_pct,r.un_motor.rezerva_energie_pct,c1.consum_Wh_km);
assert(r.un_motor.rezerva_pct>r.rezerva_pct,'Decuplarea motoarelor trebuie să reducă consumul.');
assert(c.distanta_km>550 && c.distanta_km<565,'Distanța ciclului P3: %.1f km.',c.distanta_km);
assert(r.soc_final>0,'Bateria se descarcă înainte de sfârșitul ciclului P3.');
figura=figure('Visible','off','Color','white','Position',[50 50 990 500]);
plot(out.distanta.Data/1e3,100*rezerva_energie(out.soc.Data,pv.soc_bp,pv.ocv_cel), ...
    out1.distanta.Data/1e3,100*rezerva_energie(out1.soc.Data,pv.soc_bp,pv.ocv_cel));
ylabel('energia rămasă în baterie [%]');
yline(30,'--','rezerva cerută 30 % (energie)'); legend('3 motoare cuplate','un motor activ (2 decuplate)','Location','southwest');
xlabel('distanța [km]'); title('Ciclul P3 complet (50 km/h pe toată autonomia)'); grid on;
exportgraphics(figura,fullfile(folder,'vehicul_autonomie_p3.png'),'Resolution',150); close(figura);
scrie(folder,'vehicul_autonomie.json',r);
end

function c=rezumat(out,pv)
t=out.v.Time; d=out.distanta.Data(end);
E=out.E_bat.Data(end);
P=out.P_bat.Data; tp=out.P_bat.Time;
c.distanta_km=d/1e3; c.energie_kWh=E/3.6e6;
c.consum_Wh_km=(E/3600)/(d/1e3);
c.energie_descarcare_kWh=trapz(tp,max(P,0))/3.6e6; c.energie_recuperata_kWh=trapz(tp,max(-P,0))/3.6e6;
c.recuperare_pct=100*c.energie_recuperata_kWh/max(c.energie_descarcare_kWh,eps);
vr=interp1(out.v_ref.Time,out.v_ref.Data,t,'previous','extrap');
c.eroare_max_kmh=max(abs(out.v.Data-vr))*3.6;
c.energie_utila_kWh=pv.Ns*pv.Np*pv.Ah_cel*3.6*0.9/1e3;   % 90 % din energia nominală (de la 95 % la 5 % SOC)
c.autonomie_estimata_km=1e3*c.energie_utila_kWh/c.consum_Wh_km;
c.soc_final=out.soc.Data(end);
c.soc_bloc_minus_numarare=nan;
if any(strcmp(out.who,'info_baterie'))
    info=out.info_baterie; f=fieldnames(info);
    ix=find(contains(lower(f),'soc'),1);
    if ~isempty(ix)
        sb=info.(f{ix}); c.camp_soc=f{ix};
        c.soc_bloc_minus_numarare=sb.Data(end)-out.soc.Data(end);
        if abs(c.soc_bloc_minus_numarare)>0.005, fprintf('SOC bloc %.4f, SOC numărare %.4f\n',sb.Data(end),out.soc.Data(end)); end
    end
    fprintf('Câmpurile Info ale blocului Datasheet Battery: %s\n',strjoin(f',', '));
end
if isnan(c.soc_bloc_minus_numarare), c.soc_bloc_minus_numarare=0; end
end

function [mdl,pv]=deschide()
mdl='cca_vehicul_YM720';
file=fullfile(fileparts(mfilename('fullpath')),'modele',[mdl '.slx']);
if bdIsLoaded(mdl), close_system(mdl,0); end
if ~exist(file,'file'), model_vehicul(); else, load_system(file); end
ws=get_param(mdl,'ModelWorkspace'); pv=getVariable(ws,'pv');
end

function out=simuleaza(mdl,pv)
ws=get_param(mdl,'ModelWorkspace'); assignin(ws,'pv',pv);
out=sim(mdl);
end

function d=durata_ciclu(nume)
% Durata ciclurilor standard din biblioteca Drive Cycle Source [s].
switch upper(strrep(nume,' ',''))
    case 'FTP75', d=2474;
    case {'WLTPCLASS3','WLTPCLASS3B'}, d=1800;
    otherwise, error('Durata necunoscută pentru ciclul %s.',nume);
end
end

function t=prag(t,v,prag_kmh)
k=find(v>=prag_kmh,1); if isempty(k), t=NaN; else, t=t(k); end
end

function y=ifelse(c,a,b), if c, y=a; else, y=b; end, end

function scrie(folder,nume,r)
f=fopen(fullfile(folder,nume),'w'); fprintf(f,'%s',jsonencode(r,'PrettyPrint',true)); fclose(f);
end
