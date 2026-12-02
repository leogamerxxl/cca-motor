function sonda2()
% Sonda 9: profilul real al proiectului în Drive Cycle Source — care formă trece verificările.
addpath(fullfile(fileparts(mfilename('fullpath')),'..'));
p = parametri_tractiune(); P = p.profil; T = P(end,1);
fprintf('profil: %s\n', mat2str(P,5));
t1 = (0:0.01:T).';  t2 = (0:round(T/0.01)).'/100;  t3 = linspace(0,round(T,1),round(T,1)/0.1+1).';
cand = {'colon 0.01', [t1 interp1(P(:,1),P(:,2),t1)];
        'int/100',    [t2 interp1(P(:,1),P(:,2),t2,'linear','extrap')];
        'linspace 0.1',[t3 interp1(P(:,1),P(:,2),t3,'linear','extrap')];
        'ts int/100', timeseries(interp1(P(:,1),P(:,2),t2,'linear','extrap'),t2)};
load_system('autolibshared');
for i = 1:size(cand,1)
    m = sprintf('pc%d',i); new_system(m); assignin('base','cca_profil_viteza',cand{i,2});
    ws = get_param(m,'ModelWorkspace'); assignin(ws,'p',p);
    try
        add_block('autolibshared/Drive Cycle Source',[m '/D']);
        set_param([m '/D'],'wsVar','cca_profil_viteza','srcUnit','km/h','outUnit','m/s','dt','p.Ti');
        set_param([m '/D'],'cycleVar','Workspace variable');
        add_block('simulink/Sinks/To Workspace',[m '/T'],'VariableName','v','SaveFormat','Array'); add_line(m,'D/1','T/1');
        set_param(m,'StopTime','3','Solver','FixedStepDiscrete','FixedStep','1e-4');
        o = sim(m,'ReturnWorkspaceOutputs','on'); v = o.get('v');
        fprintf('%-13s OK   v(2,5 s) = %.3f m/s\n', cand{i,1}, v(end));
    catch e
        fprintf('%-13s EȘEC %s\n', cand{i,1}, e.identifier); c = e;
        while ~isempty(c.cause), c = c.cause{1}; fprintf('     cauza %s | %s\n', c.identifier, regexprep(c.message,'\s+',' ')); end
    end
    close_system(m,0);
end
end
