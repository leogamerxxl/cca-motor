function [mdl,p] = model_tractiune(p,regim)
% Construiește și deschide ansamblul nativ Simscape Electrical R2023b.
%   model_tractiune            -> 'tractiune': comutație reală (Converter (Three-Phase), PWM p.finv = 20 kHz,
%                                 pas 1 µs); fereastră scurtă de pornire în care se văd PWM-ul și curenții de fază
%   model_tractiune([],'mediu')-> aceeași schemă și aceeași comandă, cu convertoarele native cu valori medii
%                                 (Average-Value Voltage Source Converter / Average-Value DC-DC Converter),
%                                 pas p.TsMediu (5 µs la 20 kHz): tot profilul p.profil (ciclul P3 scurtat)
%   model_tractiune([],'incarcator') -> încărcătorul CC-CV
% „p” se salvează în Model Workspace; fișierul SLX rezultat este autonom.
if nargin<2,regim='tractiune';end
if nargin<1 || isempty(p)
    p=parametri_tractiune();
    if strcmp(regim,'incarcator'),p.soc0=p.chargeSOC;end
end
base=fileparts(mfilename('fullpath'));
switch regim
    case 'tractiune',mdl='cca_tractiune_YM720'; varianta='comutatie'; p.stopSim=p.stopPWM;
    case 'mediu',mdl='cca_tractiune_YM720_mediu'; varianta='mediu'; p.Ts=p.TsMediu; p.stopSim=NaN;
    case 'incarcator',mdl='cca_incarcator_P50B'; varianta='comutatie'; p.stopSim=0.12;
    otherwise,error('Regim necunoscut: %s',regim);
end
if bdIsLoaded(mdl)
    assert(strcmp(get_param(mdl,'Dirty'),'off'),'Salvați mai întâi modificările deschise în %s.',mdl);
    close_system(mdl,0);
end
load_system('simulink'); load_system('ee_lib'); load_system('fl_lib'); load_system('nesl_utility');
new_system(mdl);
ws=get_param(mdl,'ModelWorkspace'); assignin(ws,'p',p);
if strcmp(varianta,'mediu'), stop='p.profil(end,1)'; else, stop='p.stopSim'; end   % varianta medie: tot profilul
set_param(mdl,'SolverType','Fixed-step','Solver','FixedStepDiscrete','FixedStep','p.Ts', ...
    'StopTime',stop,'ReturnWorkspaceOutputs','on','SaveTime','off','SaveOutput','off');
block(mdl,'Solver','nesl_utility/Solver Configuration','UseLocalSolver','on','LocalSolverSampleTime','p.Ts');
block(mdl,'Masa electrica','fl_lib/Electrical/Electrical Elements/Electrical Reference');
block(mdl,'Baterie P50B','ee_lib/Sources/Battery (Table-Based)', ...
    'T_dependence','simscape.enum.tablebattery.temperature_dependence.no', ...
    'SOC_port','simscape.enum.tablebattery.enable.yes','SOC_vec','p.soc','V0_vec','p.ocv', ...
    'R0_vec','p.Rpack*ones(size(p.soc))','AH','p.Ah','stateOfCharge','p.soc0', ...
    'stateOfCharge_priority','High','stateOfCharge_specify','on');
if strcmp(regim,'incarcator')
    incarcator(mdl);
    finalizare(mdl,base);
    return
end
block(mdl,'Condensator DC','fl_lib/Electrical/Electrical Elements/Capacitor', ...
    'c','p.Cdc','vc','p.bus','vc_priority','High','vc_specify','on');
sens='fl_lib/Electrical/Electrical Sensors/';
block(mdl,'Masura Ibat',[sens 'Current Sensor']);
block(mdl,'Masura Ubat',[sens 'Voltage Sensor']); block(mdl,'Masura Udc',[sens 'Voltage Sensor']);
bat='Masura Ibat/e2'; bus='Condensator DC/e1'; gnd='Masa electrica/e1';
net(mdl,'Baterie P50B/e1','Masura Ibat/e1','Masura Ubat/e1');
net(mdl,gnd,'Baterie P50B/e2','Condensator DC/e2','Masura Ubat/e2','Masura Udc/e2','Solver/phys1');
net(mdl,bus,'Masura Udc/e1');
psout(mdl,'SOC','Baterie P50B/y1','1'); psout(mdl,'Ibat','Masura Ibat/y1','A');
psout(mdl,'Ubat','Masura Ubat/y1','V'); psout(mdl,'Udc','Masura Udc/y1','V');
block(mdl,'Ceas PWM','simulink/Sources/Digital Clock','SampleTime','p.Ts');
comanda_tractiune(mdl,'dcdc','Reglare DC-DC',[240 50 390 160],varianta);
sample(mdl,'Udc control','Udc/1','p.Tdc','p.bus'); sample(mdl,'Ubat control','Ubat/1','p.Tdc','p.Unom');
wire(mdl,'Udc control/1','Reglare DC-DC/1'); wire(mdl,'Ubat control/1','Reglare DC-DC/2');
block(mdl,'Curenti bobine','simulink/Signal Routing/Mux','Inputs',num2str(p.nleg));
if strcmp(varianta,'mediu')
    block(mdl,'Factori de umplere','simulink/Signal Routing/Demux','Outputs',num2str(p.nleg));
    wire(mdl,'Reglare DC-DC/1','Factori de umplere/1');
end
for k=1:p.nleg
    n=sprintf('Faza DC %d',k); faza_dc(mdl,n,varianta);
    net(mdl,bat,[n '/left1']); net(mdl,bus,[n '/left2']); net(mdl,gnd,[n '/left3']);
    if strcmp(varianta,'mediu'), wire(mdl,sprintf('Factori de umplere/%d',k),[n '/1']);
    else, wire(mdl,sprintf('Reglare DC-DC/%d',k),[n '/1']); end
    wire(mdl,[n '/1'],sprintf('Curenti bobine/%d',k));
end
sample(mdl,'I faze control','Curenti bobine/1','p.Tdc','0');
wire(mdl,'I faze control/1','Reglare DC-DC/3'); wire(mdl,'Ceas PWM/1','Reglare DC-DC/4');
mech='fl_lib/Mechanical/';
block(mdl,'Sasiu',[mech 'Rotational Elements/Mechanical Rotational Reference']);
block(mdl,'Inertie vehicul',[mech 'Rotational Elements/Inertia'],'inertia','p.Jveh');
block(mdl,'Encoder',[mech 'Mechanical Sensors/Ideal Rotational Motion Sensor']);
block(mdl,'Cuplu rezistent',[mech 'Mechanical Sources/Ideal Torque Source']);
shaft='Inertie vehicul/m1'; frame='Sasiu/m1';
net(mdl,shaft,'Encoder/m1','Cuplu rezistent/m1'); net(mdl,frame,'Encoder/m2','Cuplu rezistent/m2');
psout(mdl,'Omega','Encoder/y1','rad/s'); psout(mdl,'Theta','Encoder/y2','rad');
sample(mdl,'Viteza encoder','Omega/1','p.Ti','0'); sample(mdl,'Pozitie encoder','Theta/1','p.Ti','0');
% Profilul de viteză: blocul Drive Cycle Source (Powertrain Blockset) citește tabelul p.profil [s, km/h];
% din dialogul lui se poate alege și un ciclu standard (FTP75, WOT) sau un fișier .mat/.xlsx.
% Fără Powertrain Blockset, același tabel intră într-un 1-D Lookup Table.
if license('test','Powertrain_Blockset') && ~isempty(ver('autoblks'))
    % Drive Cycle Source citește numai din spațiul de lucru de bază și cere date eșantionate uniform:
    % la fiecare rulare (InitFcn) și la deschidere (PostLoadFcn) modelul reeșantionează p.profil din
    % Model Workspace la 10 ms (în m/s) în variabila de bază cca_profil_viteza. Editarea lui p.profil ajunge astfel
    % direct în simulare.
    publica=['ws_=get_param(bdroot,''ModelWorkspace''); p_=ws_.getVariable(''p''); ' ...
        't_=(0:0.01:p_.profil(end,1)).''; assignin(''base'',''cca_profil_viteza'',' ...
        '[t_ interp1(p_.profil(:,1),p_.profil(:,2),t_)/3.6]); clear ws_ p_ t_'];
    set_param(mdl,'InitFcn',publica,'PostLoadFcn',publica);
    t_=(0:0.01:p.profil(end,1)).'; assignin('base','cca_profil_viteza',[t_ interp1(p.profil(:,1),p.profil(:,2),t_)/3.6]);
    load_system('autolibshared');
    block(mdl,'Profil de viteza','autolibshared/Drive Cycle Source');
    % Blocul nu convertește unitățile (verificat pe R2023b): profilul i se dă direct în m/s. Pasul de ieșire se
    % dă numeric, deoarece masca evaluează parametrii în spațiul de lucru de bază, unde p nu există.
    set_param([mdl '/Profil de viteza'],'wsVar','cca_profil_viteza','srcUnit','m/s','outUnit','m/s','dt',num2str(p.Ti));
    set_param([mdl '/Profil de viteza'],'cycleVar','Workspace variable');
else
    block(mdl,'Profil de viteza','simulink/Lookup Tables/1-D Lookup Table', ...
        'BreakpointsForDimension1','p.profil(:,1)','Table','p.profil(:,2)/3.6');
    wire(mdl,'Ceas PWM/1','Profil de viteza/1');
end
block(mdl,'Ciclu P3','simulink/Math Operations/Gain','Gain','p.gear/p.r');   % v [m/s] -> ω motor [rad/s]
wire(mdl,'Profil de viteza/1','Ciclu P3/1');
comanda_tractiune(mdl,'viteza','Reglare viteza si franare',[240 200 390 290]);
wire(mdl,'Ciclu P3/1','Reglare viteza si franare/1'); wire(mdl,'Viteza encoder/1','Reglare viteza si franare/2');
wire(mdl,'Ubat control/1','Reglare viteza si franare/3');
sample(mdl,'SOC control','SOC/1','p.Ti','p.soc0'); wire(mdl,'SOC control/1','Reglare viteza si franare/4');
psin(mdl,'Comanda sarcina','Reglare viteza si franare/2','Cuplu rezistent/u1','N*m');
axle={'Fata','Spate stanga','Spate dreapta'}; assert(numel(axle)==p.N);
for k=1:p.N
    n=axle{k}; unitate(mdl,n,varianta);
    net(mdl,bus,[n '/left1']); net(mdl,gnd,[n '/left2']);
    net(mdl,shaft,[n '/left3']); net(mdl,frame,[n '/left4']);
    src={'Reglare viteza si franare/1','Pozitie encoder/1','Viteza encoder/1','Udc control/1','Ceas PWM/1'};
    for j=1:numel(src), wire(mdl,src{j},sprintf('%s/%d',n,j)); end
    logsignal(mdl,[n '/1'],sprintf('iabc%d',k));
    logsignal(mdl,[n '/2'],sprintf('id%d',k)); logsignal(mdl,[n '/3'],sprintf('iq%d',k));
end
signals={'SOC/1','Ibat/1','Ubat/1','Udc/1','Omega/1','Ciclu P3/1','Reglare viteza si franare/1','Curenti bobine/1'};
vars={'soc','ibat','ubat','udc','omega','omega_ref','iq_ref','iL'};
for j=1:numel(vars),logsignal(mdl,signals{j},vars{j});end
for k=1:p.N, logsignal(mdl,[axle{k} '/4'],sprintf('T%d',k)); end
logsignal(mdl,'Reglare viteza si franare/3','T_cerut'); logsignal(mdl,'Reglare viteza si franare/4','T_electric');
logsignal(mdl,'Reglare viteza si franare/5','T_frana');
% Osciloscoape (fiecare grupează mărimi cu aceeași unitate; semnalele au nume, deci apar în legendă)
block(mdl,'v referinta km_h','simulink/Math Operations/Gain','Gain','3.6');
wire(mdl,'Profil de viteza/1','v referinta km_h/1');
block(mdl,'v vehicul km_h','simulink/Math Operations/Gain','Gain','p.r/p.gear*3.6');
wire(mdl,'Omega/1','v vehicul km_h/1');
logsignal(mdl,'v vehicul km_h/1','v_kmh'); logsignal(mdl,'v referinta km_h/1','vref_kmh');
scope(mdl,'Scope viteza km_h',{'v referinta km_h/1','v vehicul km_h/1'},{'v referinta','v vehicul'});
scope(mdl,'Scope cuplu [N*m]',{'Reglare viteza si franare/3','Reglare viteza si franare/4','Fata/4', ...
    'Spate stanga/4','Spate dreapta/4','Reglare viteza si franare/5'}, ...
    {'T cerut (pe motor)','T electric limitat (pe motor)','T masurat fata','T masurat spate st','T masurat spate dr','T frana mecanica (total)'});
scope(mdl,'Scope tensiuni [V]',{'Ubat/1','Udc/1'},{'U baterie','U circuit intermediar'});
scope(mdl,'Scope curent baterie [A]',{'Ibat/1'},{'I baterie (+ descarcare)'});
scope(mdl,'Scope SOC',{'SOC/1'},{'SOC'});
scope(mdl,'Scope curenti dq fata [A]',{'Reglare viteza si franare/1','Fata/3','Fata/2'},{'iq referinta','iq','id'});
scope(mdl,'Scope curenti faza fata [A]',{'Fata/1'},{'i abc'});
finalizare(mdl,base);
end

function finalizare(mdl,base)
Simulink.BlockDiagram.arrangeSystem(mdl);
set_param(mdl,'SimulationCommand','update');
file=fullfile(base,'modele',[mdl '.slx']); save_system(mdl,file);
if usejava('desktop'), open_system(mdl); end
end

function incarcator(mdl)
% Etajul DC al încărcătorului: magistrala PFC pre-reglată, buck cu diodă, baterie reală în timp fizic.
set_param(mdl,'StopTime','0.12');
block(mdl,'Iesire PFC','fl_lib/Electrical/Electrical Sources/DC Voltage Source','v0','p.chargeBus');
block(mdl,'Comutator','ee_lib/Semiconductors & Converters/Ideal Semiconductor Switch','Ron','p.Ron');
block(mdl,'Dioda de nul','fl_lib/Electrical/Electrical Elements/Diode','Vf','0.8','Ron','p.Ron');
block(mdl,'Bobina','fl_lib/Electrical/Electrical Elements/Inductor','l','p.chargeL','r','1e-3');
block(mdl,'Senzor I','fl_lib/Electrical/Electrical Sensors/Current Sensor');
block(mdl,'Senzor U','fl_lib/Electrical/Electrical Sensors/Voltage Sensor');
net(mdl,'Masa electrica/e1','Solver/phys1','Iesire PFC/e2','Dioda de nul/e1','Baterie P50B/e2','Senzor U/e2');
net(mdl,'Iesire PFC/e1','Comutator/e1'); net(mdl,'Comutator/e2','Dioda de nul/e2','Bobina/e1');
net(mdl,'Bobina/e2','Senzor I/e1'); net(mdl,'Senzor I/e2','Baterie P50B/e1','Senzor U/e1');
psout(mdl,'SOC','Baterie P50B/y1','1'); psout(mdl,'Curent','Senzor I/y1','A'); psout(mdl,'Tensiune','Senzor U/y1','V');
block(mdl,'Timp','simulink/Sources/Digital Clock','SampleTime','p.Ts');
% Medierea pe o perioadă PWM evită declanșarea pragului de tăiere pe ondulația bobinei.
for signal={'Curent','Tensiune'}
    n=['Medie ' signal{1}];
    block(mdl,n,'simulink/Discrete/Discrete Filter','Numerator', ...
        'ones(1,round(1/(p.chargeFreq*p.Ts)))/round(1/(p.chargeFreq*p.Ts))','Denominator','1','SampleTime','p.Ts');
    wire(mdl,[signal{1} '/1'],[n '/1']);
end
sample(mdl,'I citit','Medie Curent/1','p.Tdc','0');
sample(mdl,'U citita','Medie Tensiune/1','p.Tdc','interp1(p.soc,p.ocv,p.soc0)');
comanda_tractiune(mdl,'incarcator','CC-CV',[240 50 390 160]);
wire(mdl,'U citita/1','CC-CV/1'); wire(mdl,'I citit/1','CC-CV/2'); wire(mdl,'Timp/1','CC-CV/3');
psin(mdl,'Poarta','CC-CV/1','Comutator/u1','1');
logsignal(mdl,'Curent/1','ichg'); logsignal(mdl,'Tensiune/1','uchg'); logsignal(mdl,'SOC/1','soc');
logsignal(mdl,'CC-CV/2','icc_ref'); logsignal(mdl,'CC-CV/3','terminat');
end

function faza_dc(parent,n,varianta)
% O fază a DC-DC-ului bidirecțional: bobina + o semipunte. Varianta 'mediu' înlocuiește semipuntea cu
% blocul nativ Average-Value DC-DC Converter (coborâtor văzut dinspre magistrală: U_ieșire = D_sus·Udc),
% comandat cu același factor de umplere; rezistența R_on păstrează pierderile de conducție.
sys=[parent '/' n]; add_block('built-in/Subsystem',sys);
physical(sys,'Baterie','Left',1); physical(sys,'Bus','Left',2); physical(sys,'Minus','Left',3);
io(sys,'G',1,'Inport'); io(sys,'I_L',1,'Outport');
block(sys,'Bobina','fl_lib/Electrical/Electrical Elements/Inductor','l','p.Ldc','r','1e-3');
block(sys,'Senzor','fl_lib/Electrical/Electrical Sensors/Current Sensor');
net(sys,'Baterie/phys1','Senzor/e1'); net(sys,'Senzor/e2','Bobina/e1');
if strcmp(varianta,'mediu')
    block(sys,'Semipunte medie','ee_lib/Semiconductors & Converters/Converters/Average-Value DC-DC Converter', ...
        'converter_type','ee.enum.converters.dcdctype.buck');
    block(sys,'R conductie','fl_lib/Electrical/Electrical Elements/Resistor','R','p.Ron');
    net(sys,'Bus/phys1','Semipunte medie/e1'); net(sys,'Minus/phys1','Semipunte medie/e2','Semipunte medie/e4');
    net(sys,'Semipunte medie/e3','R conductie/e1'); net(sys,'R conductie/e2','Bobina/e2');
    psin(sys,'Factor de umplere','G/1','Semipunte medie/u1','1');
else
    semipunte(sys,'SiC','Bus/phys1','Bobina/e2','Minus/phys1','G/1');
end
psout(sys,'Curent','Senzor/y1','A'); wire(sys,'Curent/1','I_L/1');
Simulink.BlockDiagram.arrangeSystem(sys);
end

function unitate(parent,n,varianta)
% Un motor: invertor nativ trifazat + senzor de curent trifazat + PMSM + comanda vectorială.
sys=[parent '/' n]; add_block('built-in/Subsystem',sys);
physical(sys,'Plus','Left',1); physical(sys,'Minus','Left',2);
physical(sys,'Rotor','Left',3); physical(sys,'Carcasa','Left',4);
ins={'Iq_ref','Theta','Omega','Udc','Ceas'}; outs={'Iabc','Id','Iq','Cuplu'};
for k=1:numel(ins),io(sys,ins{k},k,'Inport');end
for k=1:numel(outs),io(sys,outs{k},k,'Outport');end
block(sys,'YM720','ee_lib/Electromechanical/Permanent Magnet/PMSM', ...
    'zero_sequence','ee.enum.park.zerosequence.exclude','nPolePairs','p.pp','Rs','p.Rs',...
    'Ld','p.Ld','Lq','p.Lq','pm_flux_linkage','p.psi','J','p.Jrot');
% Cuplul la arbore se măsoară fizic, între rotorul PMSM și arborele comun.
block(sys,'Senzor cuplu','fl_lib/Mechanical/Mechanical Sensors/Ideal Torque Sensor');
net(sys,'YM720/m1','Senzor cuplu/m1'); net(sys,'Senzor cuplu/m2','Rotor/phys1');
net(sys,'YM720/m2','Carcasa/phys1');
psout(sys,'Cuplu masurat','Senzor cuplu/y1','N*m'); wire(sys,'Cuplu masurat/1','Cuplu/1');
block(sys,'Senzor abc','ee_lib/Sensors & Transducers/Current Sensor (Three-Phase)');
net(sys,'Senzor abc/abc2','YM720/abc1');
psout(sys,'Curenti','Senzor abc/y1','A'); wire(sys,'Curenti/1','Iabc/1');
sample(sys,'Esantionare abc','Curenti/1','p.Ti','0');
comanda_tractiune(sys,'foc','Comanda vectoriala',[80 50 230 180],varianta);
src={'Esantionare abc','Theta','Omega','Iq_ref','Udc','Ceas'};
for k=1:numel(src),wire(sys,[src{k} '/1'],sprintf('Comanda vectoriala/%d',k));end
wire(sys,'Comanda vectoriala/2','Id/1'); wire(sys,'Comanda vectoriala/3','Iq/1');
conv='ee_lib/Semiconductors & Converters/Converters/';
if strcmp(varianta,'mediu')
    % Tensiunea de fază medie = m · Udc/2, cu m = indicele de modulație din comanda vectorială.
    block(sys,'Invertor mediu',[conv 'Average-Value Voltage Source Converter (Three-Phase)']);
    psin(sys,'Modulatie','Comanda vectoriala/1','Invertor mediu/u1','1');
    net(sys,'Invertor mediu/abc1','Senzor abc/abc1');
    net(sys,'Plus/phys1','Invertor mediu/e1'); net(sys,'Minus/phys1','Invertor mediu/e2');
else
    % Punte trifazată cu 6 comutatoare SiC (R_on); porțile [a+ a- b+ b- c+ c-] vin prin multiplexorul nativ.
    block(sys,'Invertor trifazat',[conv 'Converter (Three-Phase)'],'Ron','p.Ron','Vth','0.5');
    block(sys,'Multiplexor porti',[conv 'Six-Pulse Gate Multiplexer']);
    block(sys,'Porti separate','simulink/Signal Routing/Demux','Outputs','6');
    wire(sys,'Comanda vectoriala/1','Porti separate/1');
    for k=1:6, psin(sys,sprintf('Poarta %d',k),sprintf('Porti separate/%d',k),sprintf('Multiplexor porti/u%d',k),'1'); end
    net(sys,'Multiplexor porti/g1','Invertor trifazat/g1');
    net(sys,'Invertor trifazat/abc1','Senzor abc/abc1');
    net(sys,'Plus/phys1','Invertor trifazat/e1'); net(sys,'Minus/phys1','Invertor trifazat/e2');
end
Simulink.BlockDiagram.arrangeSystem(sys);
end

function semipunte(sys,n,plus,mid,minus,gate)
% Comutatoare cu rezistență de conducție și diode antiparalel explicite.
demux=[n ' porti']; block(sys,demux,'simulink/Signal Routing/Demux','Outputs','2'); wire(sys,gate,[demux '/1']);
from={plus,mid}; to={mid,minus}; labels={' sus',' jos'};
for j=1:2
    sw=[n labels{j}]; diode=[sw ' dioda'];
    block(sys,sw,'ee_lib/Semiconductors & Converters/Ideal Semiconductor Switch','Ron','p.Ron');
    block(sys,diode,'fl_lib/Electrical/Electrical Elements/Diode','Vf','0.8','Ron','p.Ron');
    net(sys,from{j},[sw '/e1'],[diode '/e2']); net(sys,to{j},[sw '/e2'],[diode '/e1']);
    psin(sys,[sw ' comanda'],sprintf('%s/%d',demux,j),[sw '/u1'],'1');
end
end

function scope(sys,n,src,names)
% Osciloscop cu o axă; semnalele intră printr-un Mux și poartă nume (apar în legendă).
block(sys,n,'simulink/Sinks/Scope','NumInputPorts','1');
if isscalar(src)
    h=add_line(sys,src{1},[n '/1'],'autorouting','on'); set_param(h,'Name',names{1});
else
    mx=[n ' semnale']; block(sys,mx,'simulink/Signal Routing/Mux','Inputs',num2str(numel(src)));
    for k=1:numel(src)
        h=add_line(sys,src{k},sprintf('%s/%d',mx,k),'autorouting','on'); set_param(h,'Name',names{k});
    end
    wire(sys,[mx '/1'],[n '/1']);
end
try, set_param([sys '/' n],'ShowLegend','on'); catch, end
end
function physical(sys,n,side,num)
block(sys,n,'built-in/PMIOPort'); set_param([sys '/' n],'Side',side,'Port',num2str(num));
end
function io(sys,n,num,kind)
block(sys,n,['built-in/' kind],'Port',num2str(num));
end
function sample(sys,n,src,period,initial)
block(sys,n,'simulink/Discrete/Unit Delay','SampleTime',period,'InitialCondition',initial);
wire(sys,src,[n '/1']);
end
function psin(sys,n,src,dst,unit)
block(sys,n,'nesl_utility/Simulink-PS Converter','Unit',unit);
wire(sys,src,[n '/1']); net(sys,[n '/y1'],dst);
end
function psout(sys,n,src,unit)
block(sys,n,'nesl_utility/PS-Simulink Converter','Unit',unit);
net(sys,src,[n '/u1']);
end
function logsignal(sys,src,name)
block(sys,['Log ' name],'simulink/Sinks/To Workspace','VariableName',name,'SaveFormat','Timeseries', ...
    'MaxDataPoints','inf','SampleTime','p.Ts','Decimation','23');
wire(sys,src,['Log ' name '/1']);
end
function block(sys,n,src,varargin)
% În R2023b unele căi din bibliotecă includ caractere newline.
try
    add_block(src,[sys '/' n],varargin{:});
catch err
    if getSimulinkBlockHandle([sys '/' n]) ~= -1, rethrow(err); end
    parts=strsplit(src,'/'); lib=parts{1}; if strcmp(lib,'built-in'),rethrow(err);end
    blocks=find_system(lib,'LookUnderMasks','all','FollowLinks','on','Type','Block');
    ix=find(strcmp(regexprep(blocks,'\s+',' '),src),1);
    if isempty(ix),rethrow(err);end
    add_block(blocks{ix},[sys '/' n],varargin{:});
end
end
function wire(sys,a,b)
add_line(sys,a,b,'autorouting','on');
end
function net(sys,src,varargin)
a=terminal(sys,src);
for k=1:numel(varargin), b=terminal(sys,varargin{k}); add_line(sys,a,b,'autorouting','on'); end
end
function h=terminal(sys,s)
% Selectează bornele după domeniu și ordinea din componentele native R2023b.
v=strsplit(s,'/'); ph=get_param([sys '/' v{1}],'PortHandles');
key=regexp(v{2},'^([a-z]+)([0-9]+)$','tokens','once'); idx=str2double(key{2});
h=[ph.LConn(:);ph.RConn(:)];
switch key{1}
    case 'left', h=ph.LConn;
    case 'right',h=ph.RConn;
    case 'phys' % port unic, inclusiv conectorii de subsistem
    otherwise
        suffix=struct('m','mechanical.rotational.rotational','e','electrical.electrical',...
            'abc','electrical.three_phase','g','electrical.twelve_phase','u','domain.input','y','domain.output');
        keep=arrayfun(@(x) endsWith(get_param(x,'ConnectionType'),suffix.(key{1})),h);
        h=h(keep);
end
assert(idx<=numel(h),'Portul %s lipsește din %s.',s,sys); h=h(idx);
end
