function verifica_tractiune(etapa)
% Rulare integrală fără argument sau pe etape în GitHub Actions.
if nargin==0,etapa='toate';end
switch etapa
    case 'toate'
        verifica_tractiune('construire'); verifica_tractiune('incarcator');
        verifica_tractiune('pornire'); verifica_tractiune('ciclu');
    case 'construire'
        failures={};
        for r={'incarcator','tractiune','mediu'}
            try, model_tractiune([],r{1});
            catch err
                disp(getReport(err,'extended','hyperlinks','off')); failures{end+1}=err.message; %#ok<AGROW>
            end
        end
        assert(isempty(failures),'Compilare: %s',strjoin(failures,' / '));
    case 'incarcator',test_incarcator();
    case 'pornire',test_pornire();
    case 'ciclu',test_vehicul();
    case 'capturi',capturi_scheme();
    case 'slabire',test_slabire();
    otherwise,error('Etapă necunoscută: %s',etapa);
end
end

function test_incarcator
[mdl,p]=redeschide('cca_incarcator_P50B');
out=sim(mdl); idx=out.ichg.Time>0.08; I=mean(out.ichg.Data(idx));
fprintf('CC: %.3f A (referință %.3f A), U=%.2f V\n',I,p.chargeCC,mean(out.uchg.Data(idx)));
assert(abs(I-p.chargeCC)<0.12*p.chargeCC && out.soc.Data(end)>out.soc.Data(1));
r=struct('I_CC_A',I,'I_CC_ref_A',p.chargeCC,'U_CC_V',mean(out.uchg.Data(idx)),'U_CV_ref_V',p.chargeCV, ...
    'I_taiere_ref_A',p.chargeCut,'CV',struct('SOC0',{},'U_V',{},'I_A',{},'terminat',{}));
% Două porniri independente la SOC ridicat păstrează capacitatea și timpul fizice.
for current=[p.chargeCC/2, 0.4*p.chargeCut]
    p.soc0=interp1(p.ocv,p.soc,p.chargeCV-current*p.Rpack);
    entry=Simulink.SimulationInput(mdl);
    entry=entry.setVariable('p',p,'Workspace',mdl);
    cv=sim(entry); stable=cv.ichg.Time>0.09;
    v=mean(cv.uchg.Data(stable)); i=mean(cv.ichg.Data(stable));
    fprintf('CV: SOC0 %.6f, Ubat %.3f V, Ibat %.3f A, final=%g\n',p.soc0,v,i,cv.terminat.Data(end));
    r.CV(end+1)=struct('SOC0',p.soc0,'U_V',v,'I_A',i,'terminat',double(cv.terminat.Data(end)));
    if current>p.chargeCut
        assert(abs(v-p.chargeCV)<0.6 && i>p.chargeCut && i<p.chargeCC && cv.terminat.Data(end)==0,'Regim CV.');
    else
        assert(cv.terminat.Data(end)==1 && abs(i)<0.2,'Terminare CC-CV.');
    end
end
scrie_json(r,'incarcator.json');
end

function test_pornire
% Varianta cu comutație: pornirea în primele p.stopPWM secunde, cu PWM real în cele trei punți.
[mdl,p]=redeschide('cca_tractiune_YM720');
out=sim(mdl);
w=out.omega.Data; ib=out.ibat.Data; vc=out.udc.Data;
iq=out.iq1.Data; iqr=out.iq_ref.Data; id=out.id1.Data; t=out.iq1.Time;
late=t>0.5*t(end);
fprintf('Pornire PWM: omega %.2f rad/s, Ibat medie %.1f A, Udc %.1f ... %.1f V, iq %.1f A (ref %.1f A), id %.1f A\n', ...
    w(end),mean(ib),min(vc),max(vc),mean(iq(late)),mean(iqr(late)),mean(id(late)));
assert(w(end)>0 && mean(ib)>0 && all(isfinite(vc)),'Pornire.');
assert(abs(mean(iq(late))-mean(iqr(late)))<0.1*max(abs(mean(iqr(late))),20),'Urmărirea i_q.');
assert(abs(mean(id(late)))<0.1*max(abs(mean(iqr(late))),20),'i_d = 0 sub viteza de bază.');
abc=squeeze(out.iabc1.Data); if size(abc,1)==3, abc=abc.'; end
assert(max(abs(sum(abc,2)))<0.1,'Curenți de fază.');
figura_pornire(out,fullfile(fileparts(mfilename('fullpath')),'rezultate'),p);
T=out.T1.Data; fprintf('Cuplu măsurat fata: %.1f N*m (cerut electric %.1f N*m)\n',mean(T(late)),mean(out.T_electric.Data(late)));
assert(mean(T(late))>0 && abs(mean(T(late))-mean(out.T_electric.Data(late)))<0.15*abs(mean(out.T_electric.Data(late))),'Cuplul măsurat.');
scrie_json(struct('durata_s',t(end),'omega_final_rad_s',w(end),'Ibat_medie_A',mean(ib), ...
    'Udc_min_V',min(vc),'Udc_max_V',max(vc),'iq_A',mean(iq(late)),'iq_ref_A',mean(iqr(late)),'id_A',mean(id(late)), ...
    'T_masurat_Nm',mean(T(late)),'T_electric_Nm',mean(out.T_electric.Data(late)), ...
    'f_PWM_invertor_Hz',p.finv,'f_PWM_dcdc_Hz',p.fdc,'Ts_s',p.Ts),'pmsm_pornire.json');
end

function scrie_json(r,nume)
% Rezultatele măsurate, citite de prezentare (prezentare/genereaza_prezentare.js).
folder=fullfile(fileparts(mfilename('fullpath')),'rezultate');
if ~exist(folder,'dir'),mkdir(folder);end
f=fopen(fullfile(folder,nume),'w'); fprintf(f,'%s',jsonencode(r,'PrettyPrint',true)); fclose(f);
end

function figura_pornire(out,folder,p)
% Curenții de fază și d/q ai motorului din față în varianta cu PWM real.
if ~exist(folder,'dir'),mkdir(folder);end
abc=squeeze(out.iabc1.Data); if size(abc,1)==3, abc=abc.'; end
t=out.iabc1.Time; z=t>=t(end)-0.02;
f=figure('Visible','off','Color','white','Position',[50 50 990 700]); tiledlayout(f,3,1,'TileSpacing','compact');
nexttile; plot(t(z),abc(z,:)); ylabel('i_{abc} față [A]'); legend('a','b','c'); grid on; title(sprintf('Ultimele 20 ms ale pornirii, PWM %g kHz',p.finv/1e3));
nexttile; plot(out.iq_ref.Time,out.iq_ref.Data,'--',out.iq1.Time,out.iq1.Data,out.id1.Time,out.id1.Data);
ylabel('i_{dq} [A]'); legend('i_q^*','i_q','i_d'); grid on;
nexttile; plot(out.udc.Time,out.udc.Data,out.ubat.Time,out.ubat.Data); ylabel('U [V]'); xlabel('t [s]');
legend('circuit intermediar','baterie'); grid on;
exportgraphics(f,fullfile(folder,'pmsm_pornire_pwm.png'),'Resolution',150); close(f);
end

function test_vehicul
% Varianta cu valori medii: ciclul P3 complet (accelerare, palier, frânare recuperativă).
[mdl,p]=redeschide('cca_tractiune_YM720_mediu');
out=sim(mdl);
r=raport_tractiune(out,p,fullfile(fileparts(mfilename('fullpath')),'rezultate'));
assert(r.vmax_kmh>47 && r.vmax_kmh<53 && abs(r.vfinal_kmh)<1,'Urmărire viteză P3.');
assert(r.Udc_range_V(1)>0.88*p.bus && r.Udc_range_V(2)<1.12*p.bus,'Tensiune DC.');
assert(r.Icel_range_A(1)>-25 && r.Icel_range_A(2)<60,'Curent P50B.');
assert(r.charge_during_braking_Wh>1 && r.E_discharge_Wh>r.E_charge_Wh,'Sensul energiei la borne.');
assert(abs(r.soc_coulomb_error)<2e-5,'Bilanțul de sarcină al bateriei.');
for k=1:p.N
    abc=squeeze(out.get(sprintf('iabc%d',k)).Data);
    if size(abc,1)==3, abc=abc.'; end
    assert(size(abc,2)==3 && all(isfinite(abc),'all') && max(abs(sum(abc,2)))<0.1,'Curenți de fază.');
end
end

function test_slabire
% Varianta cu valori medii, accelerare la maxim până la 220 km/h: peste viteza de bază (≈ 190 km/h la
% puterea limită) comanda trebuie să slăbească câmpul (i_d < 0), fără să depășească I_max și tensiunea.
% Figura și JSON-ul se salvează ÎNAINTE de verificări, ca un eșec să poată fi analizat din rezultate.
[mdl,p]=redeschide('cca_tractiune_YM720_mediu');
p.profil=[0 0; 12 220; 16 220];                          % referință mai rapidă decât poate vehiculul: limite active
ws=get_param(mdl,'ModelWorkspace'); assignin(ws,'p',p);
out=sim(mdl);
t=out.omega.Time; v=out.omega.Data*p.r/p.gear*3.6;
id=out.id1.Data; iq=out.iq1.Data; vc=out.udc.Data; is=hypot(id,iq);
r=struct('v_max_kmh',max(v),'t_0_100_s',prag(t,v,100),'t_0_200_s',prag(t,v,200),'id_min_A',min(id), ...
    'i_max_A',max(is),'Imax_A',p.Imax,'Udc_min_V',min(vc),'Udc_max_V',max(vc), ...
    't_primul_curent_peste_Imax_s',prag(t,is,1.1*p.Imax),'t_primul_Udc_sub_700_s',prag(t,-vc,-700));
fprintf('Slăbire de câmp: v max %.1f km/h, 0-100 %.2f s, 0-200 %.2f s, i_d min %.0f A, |i| max %.0f A (I_max %.0f A), Udc %.0f…%.0f V\n', ...
    r.v_max_kmh,r.t_0_100_s,r.t_0_200_s,r.id_min_A,r.i_max_A,r.Imax_A,r.Udc_min_V,r.Udc_max_V);
fprintf('Primul |i| > 1,1 I_max la %.4f s; primul Udc < 700 V la %.4f s\n',r.t_primul_curent_peste_Imax_s,r.t_primul_Udc_sub_700_s);
scrie_json(r,'pmsm_slabire_camp.json');
folder=fullfile(fileparts(mfilename('fullpath')),'rezultate');
f=figure('Visible','off','Color','white','Position',[50 50 990 1000]); tiledlayout(f,4,1,'TileSpacing','compact');
nexttile; plot(t,v,out.vref_kmh.Time,out.vref_kmh.Data,'--'); ylabel('v [km/h]'); legend('vehicul','referință'); grid on;
title('Accelerare la maxim cu slăbire de câmp (motorul din față)');
nexttile; plot(t,iq,t,id,t,is,'--',out.iq_ref.Time,out.iq_ref.Data,':'); ylabel('curent [A]'); legend('i_q','i_d','|i|','i_q^*'); grid on;
nexttile; plot(t,vc,out.ubat.Time,out.ubat.Data); ylabel('U [V]'); legend('U_{dc}','U_{bat}'); grid on;
nexttile; plot(out.ibat.Time,out.ibat.Data,out.T_electric.Time,out.T_electric.Data); ylabel('I_{bat} [A], T [N·m]');
legend('I baterie','T electric'); xlabel('t [s]'); grid on;
exportgraphics(f,fullfile(folder,'pmsm_slabire_camp.png'),'Resolution',150); close(f);
assert(r.v_max_kmh>205,'Viteza nu trece de viteza de bază (%.1f km/h).',r.v_max_kmh);
assert(r.id_min_A<-30,'Slăbirea câmpului nu este activă (i_d min %.1f A).',r.id_min_A);
assert(r.i_max_A<1.05*p.Imax,'Curentul depășește I_max (%.0f A).',r.i_max_A);
assert(r.Udc_min_V>0.88*p.bus && r.Udc_max_V<1.12*p.bus,'Tensiune DC.');
end

function t=prag(t,v,x)
k=find(v>=x,1); if isempty(k), t=NaN; else, t=t(k); end
end

function capturi_scheme
% Imaginile schemelor Simulink pentru prezentare (exact modelele din modele/, fără modificări).
folder=fullfile(fileparts(mfilename('fullpath')),'rezultate'); if ~exist(folder,'dir'),mkdir(folder);end
% Parametrii exacți ai modelului testat, din spațiul de lucru al modelului salvat (nu recalculați din fișierele de pe
% disc: în CI pasul de commit al modelelor face git pull înaintea acestui pas, deci etapele pot fi mai noi).
mdl0='cca_tractiune_YM720';
if ~bdIsLoaded(mdl0),load_system(fullfile(fileparts(mfilename('fullpath')),'modele',[mdl0 '.slx']));end
scrie_json(getVariable(get_param(mdl0,'ModelWorkspace'),'p'),'parametri_tractiune.json');
scheme={'cca_tractiune_YM720','schema_tractiune'
    'cca_tractiune_YM720/Fata','schema_unitate_pmsm'
    'cca_tractiune_YM720/Fata/Comanda vectoriala','schema_foc'
    'cca_tractiune_YM720/Reglare viteza si franare','schema_reglare_viteza'
    'cca_tractiune_YM720/Reglare DC-DC','schema_reglare_dcdc'
    'cca_incarcator_P50B','schema_incarcator'};
lipsa={};
for k=1:size(scheme,1)
    sys=scheme{k,1}; mdl=strtok(sys,'/');
    try
        if ~bdIsLoaded(mdl),load_system(fullfile(fileparts(mfilename('fullpath')),'modele',[mdl '.slx']));end
        print(['-s' sys],'-dpng','-r200',fullfile(folder,[scheme{k,2} '.png']));
        fprintf('Schema %s -> %s.png\n',sys,scheme{k,2});
    catch err
        lipsa{end+1}=sprintf('%s: %s',sys,err.message); %#ok<AGROW>
    end
end
if ~isempty(lipsa)   % fără ecran (GitHub Actions rulează MATLAB cu -nodisplay) print -s nu este disponibil
    fprintf('Schemele nu au fost exportate (%s). Prezentarea le desenează din fișierele .slx.\n',lipsa{1});
end
end

function [mdl,p]=redeschide(mdl)
file=fullfile(fileparts(mfilename('fullpath')),'modele',[mdl '.slx']);
if bdIsLoaded(mdl),close_system(mdl,0);end
open_system(file);
ws=get_param(mdl,'ModelWorkspace'); p=getVariable(ws,'p');
end
