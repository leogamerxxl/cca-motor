function P = parametri_exemple()
%PARAMETRI_EXEMPLE Aceiași parametri ca parametri_simulink, dar exemplele de curs își scriu modelele și figurile
%  în simulink/exemple_curs/modele și simulink/exemple_curs/rezultate, separat de modelele proiectului.
P = parametri_simulink();
aici = fileparts(mfilename('fullpath'));
P.dir_modele = fullfile(aici, 'modele');
P.dir_rezultate = fullfile(aici, 'rezultate');
if ~exist(P.dir_modele, 'dir'), mkdir(P.dir_modele); end
if ~exist(P.dir_rezultate, 'dir'), mkdir(P.dir_rezultate); end
end
