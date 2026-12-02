function sonda2()
% Sonda 7: ce acceptă masca Drive Cycle Source pentru „Workspace variable”.
load_system('autolibshared');
lib = 'autolibshared/Drive Cycle Source';
mi = get_param(lib,'MaskInitialization'); fprintf('--- MaskInitialization (%d caractere)\n%s\n---\n', numel(mi), mi);
try, cb = get_param(lib,'MaskCallbacks'); fprintf('callbacks: %s\n', strjoin(cb(~cellfun(@isempty,cb)),' || ')); catch, end
% funcțiile apelate din mască (dacă sunt fișiere .m lizibile)
toks = unique(regexp(mi,'(autoblks\w*|\w*[Dd]rive[Cc]ycle\w*)\s*\(','tokens'));
for k = 1:numel(toks)
    f = which(toks{k}{1}); fprintf('\nfuncție %s -> %s\n', toks{k}{1}, f);
    if endsWith(f,'.m'), t = fileread(f); fprintf('%s\n', t(1:min(end,6000))); end
end
prof = [0 0; 1.8 50; 3.8 50; 5.6 0; 6.6 0];
cases = {
 'p.profil km/h', 'p.profil', 'km/h', struct('profil',prof);
 'p.profil m/s',  'p.profil', 'm/s',  struct('profil',[prof(:,1) prof(:,2)/3.6]);
 'profil km/h',   'profil',   'km/h', prof;
 'ts km/h',       'profilTs', 'km/h', timeseries(prof(:,2),prof(:,1));
};
for i = 1:size(cases,1)
    m = sprintf('dc%d',i); new_system(m); ws = get_param(m,'ModelWorkspace');
    switch cases{i,2}
        case 'p.profil', assignin(ws,'p',cases{i,4});
        otherwise, assignin(ws,cases{i,2},cases{i,4});
    end
    try
        add_block(lib,[m '/D'],'cycleVar','Workspace variable','wsVar',cases{i,2},'srcUnit',cases{i,3},'outUnit','m/s','dt','1e-4');
        add_block('simulink/Sinks/Terminator',[m '/T']); add_line(m,'D/1','T/1');
        set_param(m,'StopTime','1'); set_param(m,'SimulationCommand','update');
        fprintf('%-14s OK\n', cases{i,1});
    catch e
        fprintf('%-14s EȘEC: %s\n', cases{i,1}, e.identifier);
        c = e; while ~isempty(c.cause), c = c.cause{1}; fprintf('    cauza: %s | %s\n', c.identifier, regexprep(c.message,'\s+',' ')); end
        for s = e.stack(1:min(end,4))', fprintf('    la %s:%d\n', s.file, s.line); end
    end
end
end
