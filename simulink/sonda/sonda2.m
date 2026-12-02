function sonda2()
% Sonda 10: unitățile și pasul acceptate de Drive Cycle Source; textul mesajelor lui de eroare.
r = fullfile(matlabroot,'resources'); d = dir(fullfile(r,'**','*rivecycle*'));
for k = 1:numel(d), fprintf('catalog: %s\n', fullfile(d(k).folder,d(k).name)); end
for k = 1:numel(d)
    if endsWith(d(k).name,'.xml'), t = fileread(fullfile(d(k).folder,d(k).name));
        m = regexp(t,'<entry key="([^"]+)">([^<]*)</entry>','tokens'); for j = 1:numel(m), fprintf('  %s = %s\n', m{j}{1}, m{j}{2}); end
    end
end
t2 = (0:300).'/100; v = min(t2/1.8,1)*50;     % 0 -> 50 km/h în 1,8 s, eșantionat la 10 ms
load_system('autolibshared'); k = 0;
for unit = {'km/h','m/s','mph','kph'}
    for dt = {'0','1e-4'}
        k = k + 1; m = sprintf('pu%d',k); new_system(m);
        data = [t2 v]; if strcmp(unit{1},'m/s'), data = [t2 v/3.6]; elseif strcmp(unit{1},'mph'), data = [t2 v/1.609344]; end
        assignin('base','cca_profil_viteza',data);
        try
            add_block('autolibshared/Drive Cycle Source',[m '/D']);
            set_param([m '/D'],'wsVar','cca_profil_viteza','srcUnit',unit{1},'outUnit','m/s','dt',dt{1});
            set_param([m '/D'],'cycleVar','Workspace variable');
            add_block('simulink/Sinks/To Workspace',[m '/T'],'VariableName','v','SaveFormat','Array'); add_line(m,'D/1','T/1');
            set_param(m,'StopTime','2.5','Solver','FixedStepDiscrete','FixedStep','1e-4');
            o = sim(m,'ReturnWorkspaceOutputs','on'); vv = o.get('v');
            fprintf('%-5s dt=%-5s OK   v(2,5 s) = %.3f m/s (aștept 13.889)\n', unit{1}, dt{1}, vv(end));
        catch e
            c = e; while ~isempty(c.cause), c = c.cause{1}; end
            fprintf('%-5s dt=%-5s EȘEC %s | %s\n', unit{1}, dt{1}, c.identifier, regexprep(c.message,'\s+',' '));
        end
        close_system(m,0);
    end
end
end
