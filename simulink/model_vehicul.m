function [mdl,pv] = model_vehicul(pv)
% Modelul la nivel de vehicul (rapid): performanțe, cicluri standard, autonomie, pantă.
%   model_vehicul            -> construiește simulink/modele/cca_vehicul_YM720.slx
% Folosește aceleași date ca modelul cu PMSM (parametri_tractiune, etapele 2-4) și blocurile cerute în cursul C4:
%   - Drive Cycle Source (Powertrain Blockset): ciclul de viteză (FTP75, WLTP sau ciclul P3 propriu);
%   - regulatorul de viteză PI cu ieșirea între -1 (frânare / generator) și 1 (motor), ca în C4;
%   - limitele motoarelor (cuplul la aderență, puterea sistemului, n_max) = protecția motoarelor;
%   - pierderile fiecărui YM720 dintr-un tabel 2-D calculat cu harta PMSM d-q (etapa 3, § 6.2);
%   - randamentul invertoarelor și al DC-DC-ului, consumul sistemelor auxiliare (12 V);
%   - Datasheet Battery (Powertrain Blockset) cu curba celulei Molicel P50B, 190s31p;
%   - vehiculul: masa (cu inerția rotoarelor), rulare, aerodinamică, panta drumului, aderență.
% Modelul nu conține comutația și curenții de fază (aceia sunt în cca_tractiune_YM720*): pasul de 10 ms
% permite cicluri de mii de secunde și ciclul P3 complet (557 km).
if nargin<1 || isempty(pv), pv=parametri_vehicul(); end
mdl='cca_vehicul_YM720';
base=fileparts(mfilename('fullpath'));
if bdIsLoaded(mdl), close_system(mdl,0); end
load_system('simulink');
new_system(mdl);
ws=get_param(mdl,'ModelWorkspace'); assignin(ws,'pv',pv);
set_param(mdl,'SolverType','Fixed-step','Solver','ode4','FixedStep','pv.dt','StopTime','pv.tstop', ...
    'ReturnWorkspaceOutputs','on','SaveTime','off','SaveOutput','off');

% Integratorul vitezei se creează primul: viteza este folosită de aproape toate blocurile.
B('Viteza vehicul','simulink/Continuous/Integrator','InitialCondition','pv.v0','LimitOutput','on', ...
    'LowerSaturationLimit','0','UpperSaturationLimit','inf');

%% Ciclul de viteză (viteza impusă) [m/s]
B('Timp','simulink/Sources/Clock');
B('Ciclu P3 (tabel)','simulink/Lookup Tables/1-D Lookup Table','BreakpointsForDimension1','pv.p3(:,1)', ...
    'Table','pv.p3(:,2)','ExtrapMethod','Clip');
W('Timp/1','Ciclu P3 (tabel)/1');
dcs=gasit({'autolibshared'},'Drive Cycle Source');
B('Ciclu standard',dcs);
try, set_param([mdl '/Ciclu standard'],'cycleVar','FTP75'); catch e, fprintf('cycleVar: %s\n',e.message); end
try, set_param([mdl '/Ciclu standard'],'outUnit','m/s'); catch e, fprintf('outUnit: %s\n',e.message); end
fprintf('Drive Cycle Source: %s\n',dcs);
K('Fara ciclu','0');
B('Alegere ciclu','simulink/Signal Routing/Multiport Switch','Inputs','3');
K('Sursa ciclu','pv.sursa');     % 1 = P3 (tabel), 2 = Drive Cycle Source, 3 = fără (accelerare la maxim)
W('Sursa ciclu/1','Alegere ciclu/1'); W('Ciclu P3 (tabel)/1','Alegere ciclu/2');
W('Ciclu standard/1','Alegere ciclu/3'); W('Fara ciclu/1','Alegere ciclu/4');
porti_libere([mdl '/Ciclu standard'],2);

%% Regulatorul de viteză („șoferul”): PI cu ieșire în [-1, 1]
B('Eroare viteza','simulink/Math Operations/Sum','Inputs','+-');
W('Alegere ciclu/1','Eroare viteza/1'); W('Viteza vehicul/1','Eroare viteza/2');
B('Regulator viteza','simulink/Continuous/PID Controller','Controller','PI','P','pv.Kp','I','pv.Ki', ...
    'LimitOutput','on','UpperSaturationLimit','1','LowerSaturationLimit','-1','AntiWindupMode','clamping');
W('Eroare viteza/1','Regulator viteza/1');
K('Acceleratie maxima','1'); K('Mod accelerare','pv.plin');
B('Comanda','simulink/Signal Routing/Switch','Criteria','u2 > Threshold','Threshold','0.5');
W('Acceleratie maxima/1','Comanda/1'); W('Mod accelerare/1','Comanda/2'); W('Regulator viteza/1','Comanda/3');
B('Comanda motor (0..1)','simulink/Discontinuities/Saturation','UpperLimit','1','LowerLimit','0');
B('Comanda frana (-1..0)','simulink/Discontinuities/Saturation','UpperLimit','0','LowerLimit','-1');
W('Comanda/1','Comanda motor (0..1)/1'); W('Comanda/1','Comanda frana (-1..0)/1');

%% Limitele de forță la roți: motoarele (cuplu, putere, n_max), aderența; recuperarea (T_rec, putere)
G('Viteza motor [rad_s]','pv.gear/pv.r','Viteza vehicul/1');
K('Viteza minima','1'); B('v (min 1 m_s)','simulink/Math Operations/MinMax','Function','max','Inputs','2');
W('Viteza vehicul/1','v (min 1 m_s)/1'); W('Viteza minima/1','v (min 1 m_s)/2');
K('Forta cuplu maxim','pv.N*pv.Tdrive*pv.gear*pv.eta_rd/pv.r');
K('Putere motoare la roti','pv.N*pv.Pdrive*pv.eta_rd');
B('Forta la putere maxima','simulink/Math Operations/Divide','Inputs','*/');
W('Putere motoare la roti/1','Forta la putere maxima/1'); W('v (min 1 m_s)/1','Forta la putere maxima/2');
K('Forta de aderenta','pv.mu_a*pv.M*pv.g*cos(atan(pv.panta/100))');
B('Forta tractiune maxima','simulink/Math Operations/MinMax','Function','min','Inputs','3');
W('Forta cuplu maxim/1','Forta tractiune maxima/1'); W('Forta la putere maxima/1','Forta tractiune maxima/2');
W('Forta de aderenta/1','Forta tractiune maxima/3');
% n_max: cuplul scade la zero în ultimul 1 % din turația maximă (limita de turație a motoarelor)
K('Turatie maxima [rad_s]','pv.wmax'); B('Rezerva turatie','simulink/Math Operations/Sum','Inputs','+-');
W('Turatie maxima [rad_s]/1','Rezerva turatie/1'); W('Viteza motor [rad_s]/1','Rezerva turatie/2');
G('Rezerva relativa','1/(0.01*pv.wmax)','Rezerva turatie/1');
B('Limita turatie (0..1)','simulink/Discontinuities/Saturation','UpperLimit','1','LowerLimit','0');
W('Rezerva relativa/1','Limita turatie (0..1)/1');
B('Forta motoare','simulink/Math Operations/Product','Inputs','3');
W('Comanda motor (0..1)/1','Forta motoare/1'); W('Forta tractiune maxima/1','Forta motoare/2');
W('Limita turatie (0..1)/1','Forta motoare/3');
% Frânarea: cererea = comanda × aderența; motoarele preiau cât permit T_rec și puterea, restul frâna mecanică
B('Cerere frana','simulink/Math Operations/Product','Inputs','2');
W('Comanda frana (-1..0)/1','Cerere frana/1'); W('Forta de aderenta/1','Cerere frana/2');
K('Forta recuperare (cuplu)','pv.N*pv.Tregen*pv.gear/(pv.r*pv.eta_rd)');
K('Putere recuperare la roti','pv.N*pv.Pdrive/pv.eta_rd');
B('Forta recuperare (putere)','simulink/Math Operations/Divide','Inputs','*/');
W('Putere recuperare la roti/1','Forta recuperare (putere)/1'); W('v (min 1 m_s)/1','Forta recuperare (putere)/2');
B('Forta recuperare maxima','simulink/Math Operations/MinMax','Function','min','Inputs','2');
W('Forta recuperare (cuplu)/1','Forta recuperare maxima/1'); W('Forta recuperare (putere)/1','Forta recuperare maxima/2');
G('-Forta recuperare maxima','-1','Forta recuperare maxima/1');
B('Frana electrica','simulink/Math Operations/MinMax','Function','max','Inputs','2');
W('Cerere frana/1','Frana electrica/1'); W('-Forta recuperare maxima/1','Frana electrica/2');
B('Frana mecanica','simulink/Math Operations/Sum','Inputs','+-');
W('Cerere frana/1','Frana mecanica/1'); W('Frana electrica/1','Frana mecanica/2');

%% Vehiculul: M_ech·dv/dt = F_motoare + F_frana − F_rulare − F_aer − F_panta
K('Rulare','pv.mu_f*pv.M*pv.g*cos(atan(pv.panta/100))');
G('v x 10','10','Viteza vehicul/1'); B('tanh v','simulink/Math Operations/Trigonometric Function','Operator','tanh');
W('v x 10/1','tanh v/1');
B('Forta rulare','simulink/Math Operations/Product','Inputs','2'); W('Rulare/1','Forta rulare/1'); W('tanh v/1','Forta rulare/2');
B('v^2','simulink/Math Operations/Math Function','Operator','square'); W('Viteza vehicul/1','v^2/1');
G('Forta aerodinamica','0.5*pv.rho*pv.S*pv.Cx','v^2/1');
K('Forta panta','pv.M*pv.g*sin(atan(pv.panta/100))');
B('Forta neta','simulink/Math Operations/Sum','Inputs','+++---');
W('Forta motoare/1','Forta neta/1'); W('Frana electrica/1','Forta neta/2'); W('Frana mecanica/1','Forta neta/3');
W('Forta rulare/1','Forta neta/4'); W('Forta aerodinamica/1','Forta neta/5'); W('Forta panta/1','Forta neta/6');
G('Acceleratie','1/pv.Mech','Forta neta/1');
W('Acceleratie/1','Viteza vehicul/1');
B('Distanta','simulink/Continuous/Integrator'); W('Viteza vehicul/1','Distanta/1');

%% Motoarele: cuplul pe motor, pierderile (tabel din harta PMSM), puterea electrică
G('Cuplu din tractiune','pv.r/(pv.gear*pv.eta_rd*pv.N)','Forta motoare/1');
G('Cuplu din recuperare','pv.r*pv.eta_rd/(pv.gear*pv.N)','Frana electrica/1');
B('Cuplu pe motor','simulink/Math Operations/Sum','Inputs','++');
W('Cuplu din tractiune/1','Cuplu pe motor/1'); W('Cuplu din recuperare/1','Cuplu pe motor/2');
B('|Cuplu|','simulink/Math Operations/Abs'); W('Cuplu pe motor/1','|Cuplu|/1');
G('Turatie motor [rpm]','30/pi','Viteza motor [rad_s]/1');
B('Pierderi motor (harta PMSM)','simulink/Lookup Tables/2-D Lookup Table','BreakpointsForDimension1','pv.loss_T', ...
    'BreakpointsForDimension2','pv.loss_n','Table','pv.loss_W','ExtrapMethod','Clip');
W('|Cuplu|/1','Pierderi motor (harta PMSM)/1'); W('Turatie motor [rpm]/1','Pierderi motor (harta PMSM)/2');
B('Putere mecanica','simulink/Math Operations/Product','Inputs','2');
W('Cuplu pe motor/1','Putere mecanica/1'); W('Viteza motor [rad_s]/1','Putere mecanica/2');
B('Putere electrica motor','simulink/Math Operations/Sum','Inputs','++');
W('Putere mecanica/1','Putere electrica motor/1'); W('Pierderi motor (harta PMSM)/1','Putere electrica motor/2');
G('Putere invertoare (c.c.)','pv.N','Putere electrica motor/1');
% Invertoare + DC-DC: la tracțiune bateria dă P/η, la recuperare primește P·η
G('P div eta','1/pv.eta_conv','Putere invertoare (c.c.)/1'); G('P x eta','pv.eta_conv','Putere invertoare (c.c.)/1');
B('Randament convertoare','simulink/Signal Routing/Switch','Criteria','u2 > Threshold','Threshold','0');
W('P div eta/1','Randament convertoare/1'); W('Putere invertoare (c.c.)/1','Randament convertoare/2');
W('P x eta/1','Randament convertoare/3');
K('Auxiliare 12 V','pv.Paux/pv.eta_ldc');
B('Putere baterie','simulink/Math Operations/Sum','Inputs','++');
W('Randament convertoare/1','Putere baterie/1'); W('Auxiliare 12 V/1','Putere baterie/2');

%% Bateria: Datasheet Battery (Powertrain Blockset), ca în C4
B('Tensiune anterioara','simulink/Discrete/Memory','InitialCondition','pv.Unom');
B('Curent baterie','simulink/Math Operations/Divide','Inputs','*/');
W('Putere baterie/1','Curent baterie/1'); W('Tensiune anterioara/1','Curent baterie/2');
dsb=gasit({'autolibshared','autolibenergystorage','autolibbattery','autolibelectric','autolibpropulsion'},'Datasheet Battery','BattChargeMax');
fprintf('Datasheet Battery: %s\n',dsb);
B('Baterie P50B 190s31p',dsb);
bat=[mdl '/Baterie P50B 190s31p'];
dp=get_param(bat,'DialogParameters'); nume=fieldnames(dp);
for k=1:numel(nume), fprintf('  %-16s %s\n',nume{k},dp.(nume{k}).Prompt); end
seteaza(bat,{'CapacityCtrl','Parameter','OutputVlt','Unfiltered','BattChargeMax','pv.Ah_cel','Em','pv.ocv_cel','CapLUTBp','pv.soc_bp','RInt','pv.R_tab', ...
    'BattTempBp','pv.T_bp','CapSOCBp','pv.soc_R','Ns','pv.Ns','Np','pv.Np','BattCapInit','pv.Ah_cel*pv.soc0'});
K('Temperatura baterie [K]','pv.Tbat');
ph=get_param(bat,'PortHandles'); fprintf('Datasheet Battery: %d intrări, %d ieșiri\n',numel(ph.Inport),numel(ph.Outport));
W('Curent baterie/1','Baterie P50B 190s31p/1'); W('Temperatura baterie [K]/1','Baterie P50B 190s31p/2');
% Ieșirea BattVolt este ultima; Info (magistrala cu SOC, energie, putere) se salvează întreagă.
nout=numel(ph.Outport);
W(sprintf('Baterie P50B 190s31p/%d',nout),'Tensiune anterioara/1');
if nout>=2, jurnal('Baterie P50B 190s31p/1','info_baterie'); end
% SOC calculat independent (numărarea sarcinii), pentru verificarea blocului
G('Variatie SOC','-1/(3600*pv.Ah_cel*pv.Np)','Curent baterie/1');
B('SOC (numarare sarcina)','simulink/Continuous/Integrator','InitialCondition','pv.soc0');
W('Variatie SOC/1','SOC (numarare sarcina)/1');
B('Energie baterie [J]','simulink/Continuous/Integrator'); W('Putere baterie/1','Energie baterie [J]/1');

%% Semnale salvate și osciloscoape
jurnal('Alegere ciclu/1','v_ref'); jurnal('Viteza vehicul/1','v'); jurnal('Comanda/1','comanda');
jurnal('Distanta/1','distanta'); jurnal('Cuplu pe motor/1','T_motor'); jurnal('Turatie motor [rpm]/1','n_motor');
jurnal('Pierderi motor (harta PMSM)/1','P_pierderi_motor'); jurnal('Putere baterie/1','P_bat'); jurnal('Curent baterie/1','I_bat');
jurnal(sprintf('Baterie P50B 190s31p/%d',nout),'U_bat'); jurnal('SOC (numarare sarcina)/1','soc');
jurnal('Energie baterie [J]/1','E_bat'); jurnal('Frana mecanica/1','F_frana_mecanica');
jurnal('Frana electrica/1','F_frana_electrica'); jurnal('Forta motoare/1','F_motoare'); jurnal('Acceleratie/1','a');
G('v ref km_h','3.6','Alegere ciclu/1'); G('v km_h','3.6','Viteza vehicul/1');
scope('Scope viteza km_h',{'v ref km_h/1','v km_h/1'});
scope('Scope cuplu motor [N*m]',{'Cuplu pe motor/1'});
scope('Scope baterie (P [W], I [A])',{'Putere baterie/1','Curent baterie/1'});
scope('Scope SOC',{'SOC (numarare sarcina)/1'});
scope('Scope forte [N]',{'Forta motoare/1','Frana electrica/1','Frana mecanica/1'});

try, Simulink.BlockDiagram.arrangeSystem(mdl); catch, end
if ~exist(fullfile(base,'modele'),'dir'), mkdir(fullfile(base,'modele')); end
set_param(mdl,'SimulationCommand','update');
save_system(mdl,fullfile(base,'modele',[mdl '.slx']));

    function B(n,src,varargin), add_block(src,[mdl '/' n],varargin{:}); end
    function W(a,b), add_line(mdl,a,b,'autorouting','on'); end
    function K(n,v), B(n,'simulink/Sources/Constant','Value',v); end
    function G(n,k,in), B(n,'simulink/Math Operations/Gain','Gain',k); W(in,[n '/1']); end
    function jurnal(src,nume)
        B(['Log ' nume],'simulink/Sinks/To Workspace','VariableName',nume,'SaveFormat','Timeseries', ...
            'SampleTime','pv.dtlog');
        W(src,['Log ' nume '/1']);
    end
    function scope(n,src)
        B(n,'simulink/Sinks/Scope','NumInputPorts','1');
        if isscalar(src), W(src{1},[n '/1']); return; end
        B([n ' semnale'],'simulink/Signal Routing/Mux','Inputs',num2str(numel(src)));
        for q=1:numel(src), W(src{q},sprintf('%s semnale/%d',n,q)); end
        W([n ' semnale/1'],[n '/1']);
    end
    function porti_libere(b,n)
        % ieșirile nefolosite (de ex. accelerația ciclului) se termină explicit
        h=get_param(b,'PortHandles');
        for q=n:numel(h.Outport)
            t=sprintf('Terminator %s %d',get_param(b,'Name'),q);
            B(t,'simulink/Sinks/Terminator'); ht=get_param([mdl '/' t],'PortHandles');
            add_line(mdl,h.Outport(q),ht.Inport(1));
        end
    end
end

function seteaza(b,pereche)
% Parametrii blocului Datasheet Battery se setează într-un singur apel: tabelele și punctele lor de
% sprijin trebuie să aibă aceleași dimensiuni când se evaluează masca (setate pe rând, nu se potrivesc).
try
    set_param(b,pereche{:});
catch e
    error('Datasheet Battery: parametrii nu au putut fi setați (%s).',e.message);
end
end

function cale=gasit(biblioteci,nume,parametru)
% Calea unui bloc de bibliotecă găsit după nume (căile diferă între versiuni): întâi bibliotecile date,
% apoi toate bibliotecile Powertrain Blockset (toolbox/autoblks). Cu „parametru”, se acceptă doar blocul
% mascat care îl are (bibliotecile de navigare conțin și subsisteme configurabile cu același nume).
if nargin<3, parametru=''; end
warning('off','Simulink:Commands:FindSystemVariantsOptionRemoval');
fis=[dir(fullfile(matlabroot,'toolbox','autoblks','**','*lib*.slx')); dir(fullfile(matlabroot,'toolbox','autoblks','**','*lib*.mdl'))];
libs=biblioteci;
for k=1:numel(fis), [~,l]=fileparts(fis(k).name); if ~any(strcmp(libs,l)), libs{end+1}=l; end, end %#ok<AGROW>
vazute={};
for k=1:numel(libs)
    for r=cauta(libs{k},nume)
        c=r{1}; vazute{end+1}=c; %#ok<AGROW>
        if isempty(parametru) || any(strcmp(get_param(c,'MaskNames'),parametru)), cale=c; return; end
        try, fprintf('  %s nu are %s; MemberBlocks: %s, TemplateBlock: %s\n',c,parametru, ...
                get_param(c,'MemberBlocks'),get_param(c,'TemplateBlock')); catch, end
    end
end
error('Blocul "%s" cu parametrul %s nu a fost găsit. Găsite: %s',nume,parametru,strjoin(vazute,' | '));
end

function r=cauta(lib,nume)
r={};
try, load_system(lib); catch, return; end
r=find_system(lib,'LookUnderMasks','all','FollowLinks','on','Name',nume)';
if isempty(r)   % numele poate conține spații multiple / newline în unele versiuni
    toate=find_system(lib,'LookUnderMasks','all','FollowLinks','on','Type','Block');
    nm=strtrim(regexprep(get_param(toate,'Name'),'\s+',' '));
    r=toate(strcmpi(nm,nume))';
end
end
