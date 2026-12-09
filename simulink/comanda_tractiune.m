function comanda_tractiune(parent, kind, name, xy, varianta)
% Subsistemele de comandă, construite numai din blocuri standard Simulink și Simscape Electrical
% (Sum, Gain, Product, MinMax, Saturation, Discrete PID Controller, Park / Inverse Park Transform, ...),
% fără blocuri MATLAB Function. VARIANTA ('comutatie' | 'mediu') alege dacă ieșirea comenzii vectoriale
% este semnalul de poartă pentru convertorul cu comutație sau unda de modulație pentru convertorul mediu.
if nargin < 5, varianta = 'comutatie'; end
PWM1 = 'ee_sl_lib/Pulse Width Modulation/PWM Generator';   % purtătoare triunghiulară nativă (Simscape Electrical)
pending = {};
load_system('ee_sl_lib');
sys = [parent '/' name]; add_block('built-in/Subsystem',sys,'Position',xy);
switch kind
    case 'viteza'
        % Regulator PI de viteză -> cuplul cerut; limitele de cuplu (motor / recuperare) depind de
        % puterea maximă, de tensiunea și de starea de încărcare a bateriei; restul cererii de frânare
        % merge la frâna mecanică. Ieșiri: i_q* [A, vârf] și cuplul rezistent total la arbore [N*m].
        inputs({'omega_ref','omega','Ubat','SOC'});
        sumerr('Eroare viteza','omega_ref','omega');
        pi_block('PI viteza','Eroare viteza','2*p.ww*(p.Jveh/p.N+p.Jrot)', ...
            'p.ww^2*(p.Jveh/p.N+p.Jrot)','-p.Tdrive','p.Tdrive','p.Ti');
        constant('Unu','1'); constant('Zero','0');
        blk('Abs viteza','simulink/Math Operations/Abs'); wire('omega','Abs viteza/1');
        minmax('Viteza minim 1 rad_s','max',{'Abs viteza','Unu'});
        constant('Putere maxima','p.Pdrive');
        blk('Cuplu la putere maxima','simulink/Math Operations/Divide','Inputs','*/');
        wire('Putere maxima','Cuplu la putere maxima/1'); wire('Viteza minim 1 rad_s','Cuplu la putere maxima/2');
        constant('Cuplu maxim motor','p.Tdrive'); constant('Cuplu maxim recuperare','p.Tregen');
        minmax('Limita motor (cuplu, putere)','min',{'Cuplu maxim motor','Cuplu la putere maxima'});
        minmax('Limita recuperare (cuplu, putere)','min',{'Cuplu maxim recuperare','Cuplu la putere maxima'});
        constant('Umin baterie','p.Umin'); constant('Umax baterie','p.Umax');
        rampa('Reducere la Umin','Ubat','Umin baterie','0.1');      % 0 la Umin, 1 la Umin + 10 V
        rampa('Reducere la Umax','Umax baterie','Ubat','0.1');      % 0 la Umax, 1 la Umax - 10 V
        rampa('Reducere la SOC 0','SOC','Zero','100');              % 0 la SOC = 0, 1 la SOC = 1 %
        rampa('Reducere la SOC 1','Unu','SOC','100');               % 0 la SOC = 1, 1 la SOC = 99 %
        product('Limita motor',{'Limita motor (cuplu, putere)','Reducere la Umin','Reducere la SOC 0'});
        product('Limita recuperare',{'Limita recuperare (cuplu, putere)','Reducere la Umax','Reducere la SOC 1'});
        gain('Limita inferioara','-1','Limita recuperare');
        blk('Limitare cuplu electric','simulink/Discontinuities/Saturation Dynamic');
        wire('Limita motor','Limitare cuplu electric/1'); wire('PI viteza','Limitare cuplu electric/2');
        wire('Limita inferioara','Limitare cuplu electric/3');
        gain('Cuplu -> i_q','1/p.Kt','Limitare cuplu electric');
        % Frâna mecanică preia diferența dintre cuplul cerut și cel electric (numai la frânare, v > 0).
        sumerr('Diferenta frana','Limitare cuplu electric','PI viteza');
        minmax('Cuplu frana (>= 0)','max',{'Diferenta frana','Zero'});
        minmax('Viteza pozitiva','max',{'omega','Zero'});
        gain('Netezire frana','2','Viteza pozitiva');                 % tanh(omega / 0,5 rad/s)
        tanh_block('tanh frana','Netezire frana');
        product('Cuplu frana pe motor',{'Cuplu frana (>= 0)','tanh frana'});
        gain('Frana mecanica','-p.N','Cuplu frana pe motor');
        % Rezistența la rulare (Coulomb netezit) și rezistența aerodinamică (∝ ω·|ω|), raportate la arbore.
        gain('Netezire rulare','2','omega'); tanh_block('tanh rulare','Netezire rulare');
        gain('Rezistenta la rulare','-p.roll','tanh rulare');
        product('omega |omega|',{'omega','Abs viteza'});
        gain('Rezistenta aerodinamica','-p.drag','omega |omega|');
        % Panta drumului p.panta [%]: M·g·sin(atan(p/100))·r/(i·η_rd), raportată la arborele motoarelor.
        constant('Cuplu panta','-p.Tpanta*sin(atan(p.panta/100))');
        blk('Cuplu rezistent total','simulink/Math Operations/Sum','Inputs','++++');
        wire('Frana mecanica','Cuplu rezistent total/1'); wire('Rezistenta la rulare','Cuplu rezistent total/2');
        wire('Rezistenta aerodinamica','Cuplu rezistent total/3'); wire('Cuplu panta','Cuplu rezistent total/4');
        outputs({'iq_ref','Sarcina_Nm','T_cerut','T_electric','T_frana'}, ...
            {'Cuplu -> i_q','Cuplu rezistent total','PI viteza','Limitare cuplu electric','Frana mecanica'});
    case 'foc'
        % Comanda vectorială (FOC), cu i_d* = 0 sub viteza de bază și slăbire de câmp peste ea, din blocuri native:
        % Park (Simscape Electrical) -> PI pe d și q -> decuplare -> Park invers -> generator PWM trifazat
        % cu modulație vectorială (SVM). Același lanț comandă și varianta cu valori medii (ieșirea ModWave).
        inputs({'Iabc','Theta','Omega','Iq_ref','Udc','Ceas'});
        gain('Unghi electric','p.pp','Theta'); gain('Viteza electrica','p.pp','Omega');
        tr = 'ee_sl_lib/Mathematical Transforms/';
        blk('Park abc->dq0',[tr 'Park Transform'],'AxisAlignment','D-axis');
        % Curenții vin eșantionați cu o perioadă de întârziere (T_i): transformata Park folosește unghiul din
        % momentul măsurării, θ − ω_e·T_i, altfel axele d și q măsurate sunt rotite cu ω_e·T_i (≈ 21° la 114 km/h).
        gain('Intarziere masura','p.Ti','Viteza electrica');
        blk('Unghi la masurare','simulink/Math Operations/Sum','Inputs','+-');
        wire('Unghi electric','Unghi la masurare/1'); wire('Intarziere masura','Unghi la masurare/2');
        wire('Iabc','Park abc->dq0/1'); wire('Unghi la masurare','Park abc->dq0/2');
        blk('Separare dq0','simulink/Signal Routing/Demux','Outputs','3'); wire('Park abc->dq0','Separare dq0/1');
        % Slăbirea câmpului (feed-forward din limita de tensiune) și protecția la supracurent:
        %   ψ_disp = k_V·(U_dc/√3)/|ω_e|,  i_d* = min(0, (√(ψ_disp² − (L_q i_q*)²) − ψ)/L_d) ∈ [−I_max, 0]
        %   |i_q| ≤ √(I_max² − i_d*²)  (cercul de curent: curentul de fază nu depășește I_max = M_max/K_t)
        % Sub viteza de bază ψ_disp > ψ, deci i_d* = 0 (comanda clasică cu i_d = 0).
        blk('Abs we','simulink/Math Operations/Abs'); wire('Viteza electrica','Abs we/1');
        constant('we minim','p.pp'); minmax('we limitat','max',{'Abs we','we minim'});
        % limita de tensiune din U_dc măsurat (nu nominal): dacă magistrala scade, slăbirea câmpului crește
        constant('Udc minim FW','0.5*p.bus'); minmax('Udc pentru FW','max',{'Udc','Udc minim FW'});
        gain('Tensiune limita','p.kV/sqrt(3)','Udc pentru FW');
        blk('psi disponibil','simulink/Math Operations/Divide','Inputs','*/');
        wire('Tensiune limita','psi disponibil/1'); wire('we limitat','psi disponibil/2');
        blk('psi disp^2','simulink/Math Operations/Math Function','Operator','square'); wire('psi disponibil','psi disp^2/1');
        gain('Lq*iq*','p.Lq','Iq_ref');
        blk('(Lq iq*)^2','simulink/Math Operations/Math Function','Operator','square'); wire('Lq*iq*','(Lq iq*)^2/1');
        sumerr('psi_d^2','psi disp^2','(Lq iq*)^2');
        constant('Zero FW','0'); minmax('psi_d^2 >= 0','max',{'psi_d^2','Zero FW'});
        blk('psi_d','simulink/Math Operations/Sqrt'); wire('psi_d^2 >= 0','psi_d/1');
        constant('psi magneti','p.psi'); sumerr('psi_d - psi','psi_d','psi magneti');
        gain('i_d slabire camp','1/p.Ld','psi_d - psi');
        minmax('i_d <= 0','min',{'i_d slabire camp','Zero FW'});
        blk('Id_ref','simulink/Discontinuities/Saturation','UpperLimit','0','LowerLimit','-p.Imax');
        wire('i_d <= 0','Id_ref/1');
        blk('Id_ref^2','simulink/Math Operations/Math Function','Operator','square'); wire('Id_ref','Id_ref^2/1');
        constant('Imax^2','p.Imax^2'); sumerr('Iq_max^2','Imax^2','Id_ref^2');
        minmax('Iq_max^2 >= 0','max',{'Iq_max^2','Zero FW'});
        blk('Iq_max','simulink/Math Operations/Sqrt'); wire('Iq_max^2 >= 0','Iq_max/1');
        gain('-Iq_max','-1','Iq_max');
        minmax('Iq_ref <= Iq_max','min',{'Iq_ref','Iq_max'});
        minmax('Iq_cmd','max',{'Iq_ref <= Iq_max','-Iq_max'});
        sumerr('Eroare d','Id_ref','Separare dq0/1'); sumerr('Eroare q','Iq_cmd','Separare dq0/2');
        for axis = {'d','q'}
            a = axis{1}; pi_block(['PI ' a],['Eroare ' a],['p.L' a '*p.wi'],'p.Rs*p.wi', ...
                '-p.bus/sqrt(3)','p.bus/sqrt(3)','p.Ti');
        end
        % Decuplare: v_d = PI_d - ω_e L_q i_q ;  v_q = PI_q + ω_e (L_d i_d + ψ_PM)
        product('we*iq',{'Viteza electrica','Separare dq0/2'}); gain('we*Lq*iq','p.Lq','we*iq');
        product('we*id',{'Viteza electrica','Separare dq0/1'}); gain('we*Ld*id','p.Ld','we*id');
        gain('we*psi','p.psi','Viteza electrica');
        blk('v_d','simulink/Math Operations/Sum','Inputs','+-'); wire('PI d','v_d/1'); wire('we*Lq*iq','v_d/2');
        blk('v_q','simulink/Math Operations/Sum','Inputs','+++'); wire('PI q','v_q/1');
        wire('we*Ld*id','v_q/2'); wire('we*psi','v_q/3');
        constant('v_0','0');
        blk('Vector dq0','simulink/Signal Routing/Mux','Inputs','3');
        wire('v_d','Vector dq0/1'); wire('v_q','Vector dq0/2'); wire('v_0','Vector dq0/3');
        blk('Park invers dq0->abc',[tr 'Inverse Park Transform'],'AxisAlignment','D-axis');
        % Compensarea întârzierii digitale: tensiunea calculată acum se aplică în medie peste 1,5 perioade de
        % eșantionare, când rotorul s-a rotit cu 1,5·ω_e·T_s (≈ 20° la 80 km/h) — fără compensare, axele d și q
        % se cuplează și bucla de curent își pierde stabilitatea la viteză mare.
        gain('Avans unghi','1.5*p.Ti','Viteza electrica');
        blk('Unghi pentru PWM','simulink/Math Operations/Sum','Inputs','++');
        wire('Unghi electric','Unghi pentru PWM/1'); wire('Avans unghi','Unghi pentru PWM/2');
        wire('Vector dq0','Park invers dq0->abc/1'); wire('Unghi pentru PWM','Park invers dq0->abc/2');
        % Generatorul PWM nativ: tensiunile de referință abc [V] și Udc -> 6 porți (0/1) și unda de modulație.
        blk('Generator PWM trifazat','ee_sl_lib/Pulse Width Modulation/PWM Generator (Three-phase, Two-level)', ...
            'CPWMMode','SVM: space vector modulation','fsw','p.finv','Ts','p.Ts');
        wire('Park invers dq0->abc','Generator PWM trifazat/1'); wire('Udc','Generator PWM trifazat/2');
        if strcmp(varianta,'mediu')
            blk('Porti nefolosite','simulink/Sinks/Terminator'); wire('Generator PWM trifazat/1','Porti nefolosite/1');
            outputs({'Modulatie','Id_A','Iq_A'},{'Generator PWM trifazat/2','Separare dq0/1','Separare dq0/2'});
        else
            blk('Unda nefolosita','simulink/Sinks/Terminator'); wire('Generator PWM trifazat/2','Unda nefolosita/1');
            outputs({'Porti','Id_A','Iq_A'},{'Generator PWM trifazat/1','Separare dq0/1','Separare dq0/2'});
        end
        blk('Ceas nefolosit','simulink/Sinks/Terminator'); wire('Ceas','Ceas nefolosit/1');
    case 'incarcator'
        % CC-CV: PI de tensiune (ieșirea = curentul cerut, limitat la I_CC) -> PI de curent ->
        % factor de umplere -> PWM; încărcarea se oprește definitiv când în CV curentul scade sub I_tăiere.
        inputs({'Ubat','Ibat','Ceas'});
        constant('Tensiune CV','p.chargeCV'); sumerr('Eroare U','Tensiune CV','Ubat');
        pi_block('PI tensiune','Eroare U','0.5/p.Rpack','20/p.Rpack','0','p.chargeCC','p.Tdc');
        sumerr('Eroare I','PI tensiune','Ibat');
        pi_block('PI curent','Eroare I','p.chargeL*2*pi*700','p.chargeL*(2*pi*700)^2/10', ...
            '-p.chargeBus/2','p.chargeBus/2','p.Tdc');
        blk('Ubat + u','simulink/Math Operations/Sum','Inputs','++'); wire('Ubat','Ubat + u/1'); wire('PI curent','Ubat + u/2');
        gain('Raportare la Ubus','1/p.chargeBus','Ubat + u');
        blk('Factor de umplere','simulink/Discontinuities/Saturation','UpperLimit','1','LowerLimit','0');
        wire('Raportare la Ubus','Factor de umplere/1');
        blk('Generator PWM',PWM1,'Tper','1/p.chargeFreq','Tdelay','0','CarrCount','Up-Down','Ts','p.Ts');
        wire('Factor de umplere','Generator PWM/1');
        compare('Comutator inchis','Generator PWM','>','0.5');
        % Condiția de terminare (după 50 ms): Ubat >= U_CV - 0,25 V și Ibat <= I_tăiere; zăvorâtă.
        compare('Dupa pornire','Ceas','>','0.05');
        compare('In CV','Ubat','>=','p.chargeCV-0.25');
        compare('Curent sub prag','Ibat','<=','p.chargeCut');
        logic('Conditie oprire','AND',{'Dupa pornire','In CV','Curent sub prag'});
        logic('Oprit','OR',{'Conditie oprire','Oprit anterior'});
        blk('Oprit anterior','simulink/Discrete/Unit Delay','InitialCondition','0','SampleTime','p.Ts');
        wire('Oprit','Oprit anterior/1');
        logic('Activ','NOT',{'Oprit'});
        logic('Poarta logica','AND',{'Comutator inchis','Activ'});
        tensiune_poarta('Poarta 0-12 V','Poarta logica');
        blk('Final','simulink/Signal Attributes/Data Type Conversion','OutDataTypeStr','double'); wire('Oprit','Final/1');
        outputs({'Poarta','Iref','Terminat'},{'Poarta 0-12 V','PI tensiune','Final'});
    case 'dcdc'
        % PI de tensiune pe magistrala de 800 V -> curentul total al bateriei, redus lângă Umin/Umax ->
        % referința pe fiecare din cele 4 faze -> PI de curent (vector) -> factor de umplere -> PWM decalat cu 90°.
        inputs({'Udc','Ubat','I_L','Ceas'});
        constant('U ref','p.bus'); sumerr('Eroare U','U ref','Udc');
        pi_block('PI tensiune','Eroare U','2*p.wbus*p.Cdc*p.bus/p.Unom', ...
            'p.wbus^2*p.Cdc*p.bus/p.Unom','-p.Ichg','p.Idis','p.Tdc');
        constant('Umin baterie','p.Umin'); constant('Umax baterie','p.Umax');
        rampa('Reducere descarcare','Ubat','Umin baterie','0.1');
        rampa('Reducere incarcare','Umax baterie','Ubat','0.1');
        blk('Sens curent','simulink/Signal Routing/Switch','Criteria','u2 >= Threshold','Threshold','0');
        wire('Reducere descarcare','Sens curent/1'); wire('PI tensiune','Sens curent/2'); wire('Reducere incarcare','Sens curent/3');
        product('Curent total cerut',{'PI tensiune','Sens curent'});
        gain('Referinta pe faza','1/p.nleg','Curent total cerut');
        sumerr('Eroare I','Referinta pe faza','I_L');                  % scalar - vector [4x1]
        % Modelul mediu al unei faze: L di/dt = Ubat - d_sus*Udc - R*i  =>  d_sus = (Ubat - u)/Udc.
        pi_block('PI curenti bobine','Eroare I','p.Ldc*p.wdc','p.Ldc*p.wdc^2/8', ...
            '-p.bus/2','p.bus/2','p.Tdc');
        blk('Ubat - u','simulink/Math Operations/Sum','Inputs','+-'); wire('Ubat','Ubat - u/1'); wire('PI curenti bobine','Ubat - u/2');
        constant('Udc minim','1'); minmax('Udc pentru umplere','max',{'Udc','Udc minim'});
        blk('Raportare la Udc','simulink/Math Operations/Divide','Inputs','*/');
        wire('Ubat - u','Raportare la Udc/1'); wire('Udc pentru umplere','Raportare la Udc/2');
        blk('Factori de umplere','simulink/Discontinuities/Saturation','UpperLimit','0.99','LowerLimit','0');   % domeniul blocului mediu
        wire('Raportare la Udc','Factori de umplere/1');
        if strcmp(varianta,'mediu')
            outputs({'D_sus'},{'Factori de umplere'});
        else
            blk('Faze','simulink/Signal Routing/Demux','Outputs','4'); wire('Factori de umplere','Faze/1');
            for k = 1:4
                % Generator PWM nativ; purtătoarea fazei k este întârziată cu (k-1)/4 din perioadă (90°).
                c = sprintf('PWM faza %d',k);
                blk(c,PWM1,'Tper','p.Tdc','Tdelay',sprintf('%d*p.Tdc/4',k-1),'CarrCount','Up-Down','Ts','p.Ts');
                wire(sprintf('Faze/%d',k),[c '/1']);
                compare(sprintf('Comparare %d',k),c,'>','0.5');
                tensiune_poarta(sprintf('Sus %d',k),sprintf('Comparare %d',k));
                logic(sprintf('Complement %d',k),'NOT',{sprintf('Comparare %d',k)});
                tensiune_poarta(sprintf('Jos %d',k),sprintf('Complement %d',k));
                blk(sprintf('Porti %d',k),'simulink/Signal Routing/Mux','Inputs','2');
                wire(sprintf('Sus %d',k),sprintf('Porti %d/1',k)); wire(sprintf('Jos %d',k),sprintf('Porti %d/2',k));
            end
            outputs({'G1','G2','G3','G4'},{'Porti 1','Porti 2','Porti 3','Porti 4'});
        end
        if strcmp(varianta,'mediu')
            blk('Ceas nefolosit','simulink/Sinks/Terminator'); wire('Ceas','Ceas nefolosit/1');
        end
end
Simulink.BlockDiagram.arrangeSystem(sys);

    % ---------------------------------------------------------------- blocuri ajutătoare
    function blk(n,src,varargin)
        add_block(src,[sys '/' n],varargin{:});
    end
    function inputs(names)
        for ii=1:numel(names), add_block('built-in/Inport',[sys '/' names{ii}],'Port',num2str(ii)); end
    end
    function outputs(names,src)
        for ii=1:numel(names)
            add_block('built-in/Outport',[sys '/' names{ii}],'Port',num2str(ii)); wire(src{ii},[names{ii} '/1']);
        end
    end
    function constant(n,expr)
        add_block('simulink/Sources/Constant',[sys '/' n],'Value',expr);
    end
    function gain(n,k,in)
        add_block('simulink/Math Operations/Gain',[sys '/' n],'Gain',k); wire(in,[n '/1']);
    end
    function sumerr(n,plus,minus)
        add_block('simulink/Math Operations/Sum',[sys '/' n],'Inputs','+-');
        wire(plus,[n '/1']); wire(minus,[n '/2']);
    end
    function pi_block(n,in,kp,ki,low,high,ts)
        % Regulator PI discret Simulink cu ieșire limitată și anti-windup prin blocarea integratorului.
        add_block('simulink/Discrete/Discrete PID Controller',[sys '/' n], ...
            'Controller','PI','P',kp,'I',ki,'SampleTime',ts,'LimitOutput','on', ...
            'LowerSaturationLimit',low,'UpperSaturationLimit',high,'AntiWindupMode','clamping');
        wire(in,[n '/1']);
    end
    function product(n,ins)
        add_block('simulink/Math Operations/Product',[sys '/' n],'Inputs',num2str(numel(ins)));
        for ii=1:numel(ins), wire(ins{ii},sprintf('%s/%d',n,ii)); end
    end
    function minmax(n,f,ins)
        add_block('simulink/Math Operations/MinMax',[sys '/' n],'Function',f,'Inputs',num2str(numel(ins)));
        for ii=1:numel(ins), wire(ins{ii},sprintf('%s/%d',n,ii)); end
    end
    function rampa(n,plus,minus,k)
        % saturare((plus - minus)*k, 0, 1): reducere liniară a limitei lângă o margine
        sumerr([n ' diferenta'],plus,minus); gain([n ' panta'],k,[n ' diferenta']);
        add_block('simulink/Discontinuities/Saturation',[sys '/' n],'UpperLimit','1','LowerLimit','0');
        wire([n ' panta'],[n '/1']);
    end
    function tanh_block(n,in)
        add_block('simulink/Math Operations/Trigonometric Function',[sys '/' n],'Operator','tanh'); wire(in,[n '/1']);
    end
    function relational(n,op,a,b)
        add_block('simulink/Logic and Bit Operations/Relational Operator',[sys '/' n],'Operator',op);
        wire(a,[n '/1']); wire(b,[n '/2']);
    end
    function compare(n,in,op,value)
        constant([n ' prag'],value); relational(n,op,in,[n ' prag']);
    end
    function logic(n,op,ins)
        add_block('simulink/Logic and Bit Operations/Logical Operator',[sys '/' n],'Operator',op, ...
            'Inputs',num2str(numel(ins)));
        for ii=1:numel(ins)
            if getSimulinkBlockHandle([sys '/' ins{ii}]) ~= -1 || contains(ins{ii},'/')
                wire(ins{ii},sprintf('%s/%d',n,ii));
            else
                pending{end+1} = {ins{ii},sprintf('%s/%d',n,ii)}; %#ok<AGROW>
            end
        end
        flush_pending();
    end
    function tensiune_poarta(n,in)
        % semnal logic -> 0/12 V pentru intrarea de comandă a comutatorului
        add_block('simulink/Signal Attributes/Data Type Conversion',[sys '/' n ' (double)'],'OutDataTypeStr','double');
        wire(in,[n ' (double)/1']); gain(n,'12',[n ' (double)']);
    end
    function wire(src,dst)
        if ~contains(src,'/'), src=[src '/1']; end
        add_line(sys,src,dst,'autorouting','on');
    end
    function flush_pending()
        keep = {};
        for ii=1:numel(pending)
            if getSimulinkBlockHandle([sys '/' pending{ii}{1}]) ~= -1, wire(pending{ii}{1},pending{ii}{2});
            else, keep{end+1} = pending{ii}; end %#ok<AGROW>
        end
        pending = keep;
    end
end
