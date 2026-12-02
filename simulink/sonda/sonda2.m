function sonda2()
% A treia sondă: blocurile de comandă din pe_sl_lib (Park, PWM două niveluri, PI, limitator dq).
load_system('pe_sl_lib');
b = find_system('pe_sl_lib','LookUnderMasks','on','FollowLinks','on','Type','Block');
fprintf('pe_sl_lib: %d blocuri\n', numel(b));
lst = regexprep(b,'\s+',' ');
keep = lst(cellfun(@(x) numel(strfind(x,'/'))<=3, lst)); fprintf('  %s\n', keep{:});
new_system('s3');
pat = '(?i)(^|/)(Park Transform|Inverse Park Transform|Clarke Transform|PWM Generator \(Three-phase, Two-level\)|PWM Generator|Discrete PI Controller.*|DQ Limiter|dq Voltage.*|PMSM Current Controller)$';
for i = 1:numel(b)
    if isempty(regexp(lst{i}, pat, 'once')) || numel(strfind(lst{i},'/'))>3, continue; end
    fprintf('\n### %s\n', lst{i});
    try
        h = add_block(b{i}, sprintf('s3/x%d',i));
        dp = get_param(h,'DialogParameters'); f = fieldnames(dp);
        for j = 1:numel(f)
            v = get_param(h,f{j}); if ~ischar(v), v='<nc>'; end
            o = ''; if isfield(dp.(f{j}),'Enum') && ~isempty(dp.(f{j}).Enum), o = [' {' strjoin(regexprep(dp.(f{j}).Enum,'\s+',' '),' | ') '}']; end
            fprintf('  %-28s = %s%s\n', f{j}, regexprep(v,'\s+',' '), o);
        end
        ph = get_param(h,'PortHandles'); fprintf('  porturi in=%d out=%d LConn=%d RConn=%d\n', numel(ph.Inport), numel(ph.Outport), numel(ph.LConn), numel(ph.RConn));
        ip = find_system(b{i},'LookUnderMasks','all','FollowLinks','on','SearchDepth',1,'BlockType','Inport');
        op = find_system(b{i},'LookUnderMasks','all','FollowLinks','on','SearchDepth',1,'BlockType','Outport');
        fprintf('  intrari: %s\n  iesiri: %s\n', strjoin(regexprep(get_param(ip,'Name'),'\s+',' '),' | '), strjoin(regexprep(get_param(op,'Name'),'\s+',' '),' | '));
        try, fprintf('  descriere: %s\n', regexprep(get_param(h,'MaskDescription'),'\s+',' ')); catch, end
    catch e, fprintf('  eroare: %s\n', e.message); end
end
end
