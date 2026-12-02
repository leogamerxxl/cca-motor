function sonda_biblioteci()
% Listează căile exacte, parametrii și porturile blocurilor native candidate (R2023b).
load_system('ee_lib'); load_system('simulink'); load_system('nesl_utility');
keys = {'Park','Clarke','PWM','Converter (Three-Phase)','Average-Value','Six-Pulse', ...
        'Space Vector','Limiter','PMSM','Field-Oriented','Current Controller','Gate','Modulat'};
blocks = find_system('ee_lib','LookUnderMasks','on','FollowLinks','on','Type','Block');
names = regexprep(get_param(blocks,'Name'),'\s+',' ');
tmp = 'sonda_tmp'; if bdIsLoaded(tmp), close_system(tmp,0); end; new_system(tmp);
seen = {};
for i = 1:numel(blocks)
    if ~any(cellfun(@(k) contains(names{i},k), keys)), continue; end
    parent = get_param(blocks{i},'Parent');
    if ~strcmp(get_param(parent,'Type'),'block_diagram') && ~strcmp(get_param(parent,'BlockType'),'SubSystem'), continue; end
    path = regexprep(blocks{i},'\s+',' ');
    if any(strcmp(seen,path)), continue; end
    % doar blocurile din bibliotecă (nu interiorul altor blocuri mascate)
    if numel(strfind(path,'/')) > 4, continue; end
    seen{end+1} = path; %#ok<AGROW>
    fprintf('\n### %s\n', path);
    try
        h = add_block(blocks{i}, sprintf('%s/b%d',tmp,i));
        dp = get_param(h,'DialogParameters');
        if isstruct(dp)
            f = fieldnames(dp);
            for j = 1:numel(f)
                v = get_param(h,f{j});
                if ischar(v), v = regexprep(v,'\s+',' '); if numel(v)>80, v=[v(1:80) '...']; end
                else, v = '<non-char>'; end
                opts = '';
                if isfield(dp.(f{j}),'Enum') && ~isempty(dp.(f{j}).Enum)
                    e = dp.(f{j}).Enum; opts = [' {' strjoin(regexprep(e,'\s+',' '),' | ') '}'];
                    if numel(opts)>300, opts=[opts(1:300) '...}']; end
                end
                fprintf('  %-34s = %s%s\n', f{j}, v, opts);
            end
        end
        ph = get_param(h,'PortHandles');
        fprintf('  porturi: in=%d out=%d LConn=%d RConn=%d\n', numel(ph.Inport), numel(ph.Outport), numel(ph.LConn), numel(ph.RConn));
        c = [ph.LConn(:); ph.RConn(:)];
        for j = 1:numel(c)
            fprintf('    conn %d: %s\n', j, get_param(c(j),'ConnectionType'));
        end
        delete_block(h);
    catch err
        fprintf('  (nu se poate insera: %s)\n', err.message);
    end
end
close_system(tmp,0);
end
