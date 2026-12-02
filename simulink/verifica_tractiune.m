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
    otherwise,error('Etapă necunoscută: %s',etapa);
end
end

function test_incarcator
[mdl,p]=redeschide('cca_incarcator_P50B');
out=sim(mdl); idx=out.ichg.Time>0.08; I=mean(out.ichg.Data(idx));
fprintf('CC: %.3f A (referință %.3f A), U=%.2f V\n',I,p.chargeCC,mean(out.uchg.Data(idx)));
assert(abs(I-p.chargeCC)<0.12*p.chargeCC && out.soc.Data(end)>out.soc.Data(1));
% Două porniri independente la SOC ridicat păstrează capacitatea și timpul fizice.
for current=[p.chargeCC/2, 0.4*p.chargeCut]
    p.soc0=interp1(p.ocv,p.soc,p.chargeCV-current*p.Rpack);
    entry=Simulink.SimulationInput(mdl);
    entry=entry.setVariable('p',p,'Workspace',mdl);
    cv=sim(entry); stable=cv.ichg.Time>0.09;
    v=mean(cv.uchg.Data(stable)); i=mean(cv.ichg.Data(stable));
    fprintf('CV: SOC0 %.6f, Ubat %.3f V, Ibat %.3f A, final=%g\n',p.soc0,v,i,cv.terminat.Data(end));
    if current>p.chargeCut
        assert(abs(v-p.chargeCV)<0.6 && i>p.chargeCut && i<p.chargeCC && cv.terminat.Data(end)==0,'Regim CV.');
    else
        assert(cv.terminat.Data(end)==1 && abs(i)<0.2,'Terminare CC-CV.');
    end
end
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
assert(abs(mean(id(late)))<0.1*max(abs(mean(iqr(late))),20),'i_d = 0.');
abc=squeeze(out.iabc1.Data); if size(abc,1)==3, abc=abc.'; end
assert(max(abs(sum(abc,2)))<0.1,'Curenți de fază.');
figura_pornire(out,fullfile(fileparts(mfilename('fullpath')),'rezultate'));
T=out.T1.Data; fprintf('Cuplu măsurat fata: %.1f N*m (cerut electric %.1f N*m)\n',mean(T(late)),mean(out.T_electric.Data(late)));
assert(mean(T(late))>0 && abs(mean(T(late))-mean(out.T_electric.Data(late)))<0.15*abs(mean(out.T_electric.Data(late))),'Cuplul măsurat.');
end

function figura_pornire(out,folder)
% Curenții de fază și d/q ai motorului din față în varianta cu PWM real.
if ~exist(folder,'dir'),mkdir(folder);end
abc=squeeze(out.iabc1.Data); if size(abc,1)==3, abc=abc.'; end
t=out.iabc1.Time; z=t>=t(end)-0.02;
f=figure('Visible','off','Color','white','Position',[50 50 990 700]); tiledlayout(f,3,1,'TileSpacing','compact');
nexttile; plot(t(z),abc(z,:)); ylabel('i_{abc} față [A]'); legend('a','b','c'); grid on; title('Ultimele 20 ms ale pornirii, PWM 10 kHz');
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

function [mdl,p]=redeschide(mdl)
file=fullfile(fileparts(mfilename('fullpath')),'modele',[mdl '.slx']);
if bdIsLoaded(mdl),close_system(mdl,0);end
open_system(file);
ws=get_param(mdl,'ModelWorkspace'); p=getVariable(ws,'p');
end
