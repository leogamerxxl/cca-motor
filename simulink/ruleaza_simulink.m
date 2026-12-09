%% Simularea proiectului CCA: trei PMSM YM720 și bateria Molicel P50B.
% Din folderul simulink: ruleaza_simulink. Pentru exemplele C3 / SPS: ruleaza_exemple_curs din simulink/exemple_curs.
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
    % Ciclul P3 complet: modelul cu valori medii (câteva minute).
    [mdl,p]=model_tractiune([],'mediu');
    out=sim(mdl);
    rezultate_pmsm=raport_tractiune(out,p,fullfile(aici,'rezultate'));
    % Pornirea cu PWM real (fereastră scurtă; pas 1 µs): curenții de fază și ondulațiile.
    mdl_pwm=model_tractiune();
    out_pwm=sim(mdl_pwm);
end
if any(strcmp('incarcator',selectie))
    mdl_incarcator=model_tractiune([],'incarcator');
    out_incarcator=sim(mdl_incarcator);
end
if ~isempty(legacy)
    MODELE=legacy;
    addpath(fullfile(aici,'exemple_curs'));
    ruleaza_exemple_curs
end
