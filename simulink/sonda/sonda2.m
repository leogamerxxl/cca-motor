function sonda2()
% A doua sondă: unde sunt blocurile de comandă (Park, PWM) și ce valori acceptă câteva opțiuni.
load_system('ee_lib');
top = find_system('ee_lib','SearchDepth',1,'Type','Block');
fprintf('ee_lib nivel 1:\n'); fprintf('  %s\n', top{:});
d = fullfile(matlabroot,'toolbox','physmod','elec');
f = dir(fullfile(d,'**','*.slx')); f = [f; dir(fullfile(d,'**','*.mdl'))];
fprintf('\nBiblioteci .slx/.mdl în %s:\n', d);
for k = 1:numel(f), fprintf('  %s\n', fullfile(strrep(f(k).folder,d,''),f(k).name)); end
for lib = {'ee_lib','eelib','powerlib','sps_lib','simulink'}
    try
        load_system(lib{1});
        b = find_system(lib{1},'LookUnderMasks','on','FollowLinks','on','Regexp','on','Name','(?i)park|pwm|clarke|space vector');
        fprintf('\n%s -> %d potriviri\n', lib{1}, numel(b)); fprintf('  %s\n', b{1:min(end,40)});
    catch e, fprintf('\n%s: %s\n', lib{1}, e.message); end
end
for en = {'ee.enum.converters.protectiondiode','ee.enum.converters.dcdctype','ee.enum.converters.switchingdevice', ...
          'ee.enum.controlport','ee.enum.converters.losses','ee.enum.converters.frequency','ee.enum.converters.controlinput'}
    try, m = enumeration(en{1}); fprintf('\n%s: %s\n', en{1}, strjoin(arrayfun(@char,m,'uni',0),', '));
    catch e, fprintf('\n%s: %s\n', en{1}, e.message); end
end
new_system('s2'); 
for b = {'ee_lib/Semiconductors & Converters/Converters/Average-Value Voltage Source Converter (Three-Phase)', ...
         'ee_lib/Semiconductors & Converters/Converters/Average-Value DC-DC Converter', ...
         'ee_lib/Semiconductors & Converters/Converters/Converter (Three-Phase)', ...
         'ee_lib/Semiconductors & Converters/Converters/Six-Pulse Gate Multiplexer'}
    h = add_block(b{1}, ['s2/x' num2str(randi(1e6))]);
    cp = get_param(h,'ComponentPath'); fprintf('\n=== %s  [%s]\n', b{1}, cp);
    try, disp(evalc(['help ' cp])); catch e, disp(e.message); end
    ph = get_param(h,'PortHandles'); c = [ph.LConn ph.RConn];
    for j = 1:numel(c), fprintf('  conn %d %s label?\n', j, get_param(c(j),'ConnectionType')); end
end
end
