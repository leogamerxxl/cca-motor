%% Simularea proiectului CCA: trei PMSM YM720 și bateria Molicel P50B.
% Din folderul simulink: ruleaza_simulink. Pentru exemplele C3 / SPS: ruleaza_exemple_curs.
aici=fileparts(mfilename('fullpath')); addpath(aici);
if contains(which('add_block'),'verificare_octave')
    rmpath(fullfile(aici,'verificare_octave'));
end
if exist('MODELE','var')
    selectie=MODELE; clear MODELE
else
    selectie={'ansamblu','incarcator'};
end
legacy=setdiff(selectie,{'ansamblu','masina','tractiune','incarcator'},'stable');
if ~isempty(intersect(selectie,{'ansamblu','masina','tractiune'}))
    [mdl,p]=model_tractiune();
    out=sim(mdl);
    rezultate_pmsm=raport_tractiune(out,p,fullfile(aici,'rezultate'));
end
if any(strcmp('incarcator',selectie))
    mdl_incarcator=model_tractiune([],'incarcator');
    out_incarcator=sim(mdl_incarcator);
end
if ~isempty(legacy)
    MODELE=legacy;
    ruleaza_exemple_curs
end
