function comanda_tractiune(parent, kind, name, xy)
% Subsisteme de comandă discrete; PI-urile sunt blocuri standard Simulink.
sys = [parent '/' name]; add_block('built-in/Subsystem',sys,'Position',xy);
switch kind
    case 'viteza'
        inputs({'omega_ref','omega','Ubat','SOC'});
        sumerr('Eroare viteza','omega_ref','omega');
        pi_block('PI viteza','Eroare viteza','2*p.ww*(p.Jveh/p.N+p.Jrot)', ...
            'p.ww^2*(p.Jveh/p.N+p.Jrot)','-p.Tdrive','p.Tdrive','p.Ti');
        chart('Limite cuplu',{'PI viteza','omega','Ubat','SOC'}, ...
            '[p.Tdrive p.Tregen p.Pdrive p.N p.Umin p.Umax p.Kt p.roll p.drag]',{
          'function [iq,loadTorque] = cmd(t,w,v,s,k)'
          'speed = max(abs(w),1);'
          'mot = min(k(1),k(3)/speed)*min(1,max(0,(v-k(5))/10))*min(1,max(0,s/.01));'
          'rec = min(k(2),k(3)/speed)*min(1,max(0,(k(6)-v)/10))*min(1,max(0,(1-s)/.01));'
          'electric = max(-rec,min(mot,t));'
          'iq = electric/k(7);'
          'brake = max(0,electric-t)*tanh(max(w,0)/0.5);'
          'loadTorque = -k(4)*brake - k(8)*tanh(w/0.5) - k(9)*w*abs(w);'
          'end'});
        outputs({'iq_ref','Sarcina_Nm'},{'Limite cuplu/1','Limite cuplu/2'});
    case 'foc'
        inputs({'Iabc','Theta','Omega','Iq_ref','Udc','Ceas'});
        chart('Park',{'Iabc','Theta'},'p.pp',{
          'function [id,iq] = park(i,theta,poles)'
          'a = theta*poles + [0;-2*pi/3;2*pi/3];'
          'id = (2/3)*sum(i(:).*cos(a)); iq = -(2/3)*sum(i(:).*sin(a));'
          'end'});
        constant('Id_ref','0'); sumerr('Eroare d','Id_ref','Park/1');
        sumerr('Eroare q','Iq_ref','Park/2');
        for axis = {'d','q'}
            a=axis{1}; pi_block(['PI ' a],['Eroare ' a],['p.L' a '*p.wi'],'p.Rs*p.wi', ...
                '-p.bus/sqrt(3)','p.bus/sqrt(3)','p.Ti');
        end
        chart('Decuplare si modulatie',{'PI d','PI q','Park/1','Park/2','Theta','Omega','Udc'}, ...
            '[p.pp p.Ld p.Lq p.psi]',{
          'function d = svpwm(ud,uq,id,iq,theta,w,v,k)'
          'we = k(1)*w; vd = ud-we*k(3)*iq; vq = uq+we*(k(2)*id+k(4));'
          'v = max(v,1); scale = min(1,0.96*v/(sqrt(3)*max(hypot(vd,vq),1e-9)));'
          'a = k(1)*theta + [0;-2*pi/3;2*pi/3];'
          'vabc = scale*(vd*cos(a)-vq*sin(a));'
          'd = 0.5 + (vabc-(max(vabc)+min(vabc))/2)/v;'
          'end'});
        chart('PWM trifazat',{'Decuplare si modulatie','Ceas'},'p.finv',{
          'function g = gates(d,t,f)'
          'carrier = 1-abs(2*mod(t*f,1)-1);'
          'hi = double(d(:)>carrier);'
          'g = reshape([hi.*12, (1-hi).*12].'',6,1);'
          'end'});
        outputs({'Porti','Id_A','Iq_A'},{'PWM trifazat/1','Park/1','Park/2'});
    case 'incarcator'
        inputs({'Ubat','Ibat','Ceas'});
        constant('Tensiune CV','p.chargeCV'); sumerr('Eroare U','Tensiune CV','Ubat');
        pi_block('PI tensiune','Eroare U','0.5/p.Rpack','20/p.Rpack','0','p.chargeCC','p.Tdc');
        sumerr('Eroare I','PI tensiune','Ibat');
        pi_block('PI curent','Eroare I','p.chargeL*2*pi*700','p.chargeL*(2*pi*700)^2/10', ...
            '-p.chargeBus/2','p.chargeBus/2','p.Tdc');
        chart('PWM si oprire',{'PI curent','Ubat','Ibat','Ceas'},'[p.chargeBus p.chargeFreq p.chargeCV p.chargeCut]',{
          'function [g,done] = buck(u,v,i,t,k)'
          'persistent stop; if isempty(stop), stop=false; end'
          'if t>0.05 && v>=k(3)-0.25 && i<=k(4), stop=true; end'
          'd = max(0,min(1,(v+u)/k(1)));'
          'g = 12*double(~stop && d>1-abs(2*mod(t*k(2),1)-1)); done=double(stop);'
          'end'});
        outputs({'Poarta','Iref','Final'},{'PWM si oprire/1','PI tensiune/1','PWM si oprire/2'});
    case 'dcdc'
        inputs({'Udc','Ubat','I_L','Ceas'});
        constant('U ref','p.bus'); sumerr('Eroare U','U ref','Udc');
        pi_block('PI tensiune','Eroare U','2*p.wbus*p.Cdc*p.bus/p.Unom', ...
            'p.wbus^2*p.Cdc*p.bus/p.Unom','-p.Ichg','p.Idis','p.Tdc');
        chart('Referinta pe faza',{'PI tensiune','Ubat'},'[p.nleg p.Umin p.Umax]',{
          'function y = ref(total,v,k)'
          'if total >= 0, m = (v-k(2))/10; else, m = (k(3)-v)/10; end'
          'y = ones(4,1)*total*min(1,max(0,m))/k(1);'
          'end'});
        sumerr('Eroare I','Referinta pe faza','I_L');
        % Modelul mediu al unei bobine: L di/dt = Ubat - d_sus*Udc - R*i.
        pi_block('PI curenti bobine','Eroare I','p.Ldc*p.wdc','p.Ldc*p.wdc^2/8', ...
            '-p.bus/2','p.bus/2','p.Tdc');
        chart('PWM intercalat',{'PI curenti bobine','Ubat','Udc','Ceas'},'p.fdc',{
          'function [g1,g2,g3,g4] = pwm(u,vb,vc,t,f)'
          'd = min(1,max(0,(vb-u(:))/max(vc,1)));'
          'ph = mod(t*f+(0:3).''/4,1); hi = double(d>1-abs(2*ph-1));'
          'gates = 12*[hi.''];'
          'g1 = [gates(1);12-gates(1)]; g2 = [gates(2);12-gates(2)];'
          'g3 = [gates(3);12-gates(3)]; g4 = [gates(4);12-gates(4)];'
          'end'});
        outputs({'G1','G2','G3','G4'},{'PWM intercalat/1','PWM intercalat/2','PWM intercalat/3','PWM intercalat/4'});
end
Simulink.BlockDiagram.arrangeSystem(sys);
    function inputs(names)
        for ii=1:numel(names)
            add_block('built-in/Inport',[sys '/' names{ii}],'Port',num2str(ii));
        end
    end
    function outputs(names,src)
        for ii=1:numel(names)
            add_block('built-in/Outport',[sys '/' names{ii}],'Port',num2str(ii)); wire(src{ii},[names{ii} '/1']);
        end
    end
    function constant(n,expr)
        add_block('simulink/Sources/Constant',[sys '/' n],'Value',expr);
    end
    function sumerr(n,plus,minus)
        add_block('simulink/Math Operations/Sum',[sys '/' n],'Inputs','+-');
        wire(plus,[n '/1']); wire(minus,[n '/2']);
    end
    function pi_block(n,in,kp,ki,low,high,ts)
        add_block('simulink/Discrete/Discrete PID Controller',[sys '/' n], ...
            'Controller','PI','P',kp,'I',ki,'SampleTime',ts,'LimitOutput','on', ...
            'LowerSaturationLimit',low,'UpperSaturationLimit',high,'AntiWindupMode','clamping');
        wire(in,[n '/1']);
    end
    function chart(n,src,cfg,lines)
        path=[sys '/' n]; add_block('simulink/User-Defined Functions/MATLAB Function',path);
        chartObj=find(sfroot,'-isa','Stateflow.EMChart','Path',path);
        chartObj.Script=strjoin(lines,newline);
        constant([n ' param'],cfg); src{end+1}=[n ' param'];
        for ii=1:numel(src), wire(src{ii},sprintf('%s/%d',n,ii)); end
    end
    function wire(src,dst)
        if ~contains(src,'/'), src=[src '/1']; end
        add_line(sys,src,dst,'autorouting','on');
    end
end
