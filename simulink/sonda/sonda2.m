function sonda2()
% Sonda 6: blocul Drive Cycle Source (Powertrain Blockset) și Ideal Torque Sensor.
fprintf('Powertrain licență: %d, instalat: %d\n', license('test','Powertrain_Blockset'), ~isempty(ver('autoblks')));
new_system('s6');
cands = {};
for lib = {'autolibshared','autolibdrivecycle','powertrainlib','autoblkssharedlib','vdynlibcommon'}
    try, load_system(lib{1}); b = find_system(lib{1},'LookUnderMasks','on','FollowLinks','on','Regexp','on','Name','(?i)drive cycle');
         fprintf('%s: %s\n', lib{1}, strjoin(regexprep(b,'\s+',' '),' ; ')); cands = [cands; b(:)]; %#ok<AGROW>
    catch e, fprintf('%s: %s\n', lib{1}, e.message); end
end
w = which('-all','autolibshared'); fprintf('autolibshared: %s\n', strjoin(w,' ; '));
cands = unique(cands);
for i = 1:numel(cands)
    fprintf('\n### %s\n', regexprep(cands{i},'\s+',' '));
    try
        h = add_block(cands{i}, sprintf('s6/d%d',i)); dp = get_param(h,'DialogParameters'); f = fieldnames(dp);
        for j = 1:numel(f)
            v = get_param(h,f{j}); if ~ischar(v), v='<nc>'; end
            o = ''; if isfield(dp.(f{j}),'Enum') && ~isempty(dp.(f{j}).Enum), o = [' {' strjoin(regexprep(dp.(f{j}).Enum,'\s+',' '),' | ') '}']; end
            if numel(o) > 900, o = [o(1:900) '...}']; end
            fprintf('  %-26s = %s%s\n', f{j}, regexprep(v,'\s+',' '), o);
        end
        ph = get_param(h,'PortHandles'); fprintf('  porturi in=%d out=%d\n', numel(ph.Inport), numel(ph.Outport));
    catch e, fprintf('  eroare: %s\n', e.message); end
end
load_system('fl_lib');
h = add_block('fl_lib/Mechanical/Mechanical Sensors/Ideal Torque Sensor','s6/T');
ph = get_param(h,'PortHandles'); c = [ph.LConn ph.RConn];
fprintf('\nIdeal Torque Sensor: LConn=%d RConn=%d\n', numel(ph.LConn), numel(ph.RConn));
for j = 1:numel(c), fprintf('  conn %d %s\n', j, get_param(c(j),'ConnectionType')); end
end
