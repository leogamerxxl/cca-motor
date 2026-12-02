function sonda2()
% A patra sondă: cum se deschide ee_lib/Control și ce conține.
load_system('ee_lib');
c = 'ee_lib/Control';
for prm = {'BlockType','LinkStatus','ReferenceBlock','OpenFcn','LoadFcn','MaskType','Mask'}
    try, v = get_param(c,prm{1}); if ~ischar(v), v = mat2str(v); end; fprintf('%s = %s\n', prm{1}, v); catch e, fprintf('%s: %s\n', prm{1}, e.message); end
end
ch = find_system(c,'LookUnderMasks','all','FollowLinks','on','SearchDepth',2,'Type','Block');
fprintf('copii (%d):\n', numel(ch)); fprintf('  %s\n', regexprep(ch{:},'\s+',' '));
% Încercare: bibliotecile încărcate după deschiderea ee_lib/Control
before = find_system('SearchDepth',0,'Type','block_diagram');
try, open_system(c); catch e, fprintf('open_system: %s\n', e.message); end
after = find_system('SearchDepth',0,'Type','block_diagram');
fprintf('biblioteci noi: %s\n', strjoin(setdiff(after,before),', '));
libs = setdiff(after,before);
for k = 1:numel(libs)
    b = find_system(libs{k},'LookUnderMasks','on','FollowLinks','on','Type','Block');
    b = regexprep(b,'\s+',' '); b = b(cellfun(@(x) numel(strfind(x,'/'))<=2, b));
    fprintf('\n%s (%d):\n', libs{k}, numel(b)); fprintf('  %s\n', b{:});
end
% Căutare după nume în fișierele bibliotecilor de pe calea MATLAB
w = which('-all','ee_lib'); fprintf('\nee_lib: %s\n', strjoin(w,' ; '));
for nm = {'eeControlLib','ee_control_lib','eelib_control','ee_lib_control','pe_lib'}
    fprintf('%s -> %s\n', nm{1}, which(nm{1}));
end
end
