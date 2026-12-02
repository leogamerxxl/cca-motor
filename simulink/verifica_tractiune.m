function verifica_tractiune
% Inspecție în MATLAB R2023b a blocurilor native utilizate la tracțiune.
for lib = {'ee_lib','fl_lib','nesl_utility'}
    load_system(lib{1});
    for block = {'PMSM','Battery (Table-Based)','Half-Bridge (Ideal, Switching)', ...
            'Converter (Three-Phase)','Current and Voltage Sensor (Three-Phase)', ...
            'Current Sensor (Three-Phase)','Phase Splitter','PS-Simulink Converter', ...
            'Ideal Rotational Motion Sensor','Capacitor'}
        hits = find_system(lib{1},'LookUnderMasks','none','FollowLinks','off','Name',block{1});
        for k = 1:numel(hits)
            fprintf('\n%s\n', hits{k});
            disp(fieldnames(get_param(hits{k}, 'DialogParameters'))');
        end
    end
end
end
