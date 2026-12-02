function sonda2()
% A cincea sondă: blocurile de comandă din ee_sl_lib (deschisă de ee_lib/Control).
load_system('ee_sl_lib');
b = find_system('ee_sl_lib','LookUnderMasks','on','FollowLinks','on','Type','Block');
lst = regexprep(b,'\s+',' ');
keep = lst(cellfun(@(x) numel(strfind(x,'/'))<=2, lst)); fprintf('ee_sl_lib: %d blocuri\n', numel(keep)); fprintf('  %s\n', keep{:});
new_system('s3');
pat = '(?i)/(Park Transform|Inverse Park Transform|PWM Generator \(Three-phase, Two-level\)|PWM Generator|Discrete PI Controller.*|DQ Limiter|DQ Voltage Limiter)$';
for i = 1:numel(b)
    if isempty(regexp(lst{i}, pat, 'once')) || numel(strfind(lst{i},'/'))>2, continue; end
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
        if ~isempty(ip), fprintf('  intrari: %s\n', strjoin(regexprep(get_param(ip,'Name'),'\s+',' '),' | ')); end
        if ~isempty(op), fprintf('  iesiri: %s\n', strjoin(regexprep(get_param(op,'Name'),'\s+',' '),' | ')); end
        try, fprintf('  descriere: %s\n', regexprep(get_param(h,'MaskDescription'),'\s+',' ')); catch, end
    catch e, fprintf('  eroare: %s\n', e.message); end
end
end
