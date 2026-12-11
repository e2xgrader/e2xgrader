from nbgrader.apps.baseapp import NbGrader

class E2xGraderMetadataValidator(NbGrader):
    name = 'e2xgrader_metadata_validator'
    description = 'validates e2xgrader metadata of notebook cells'

    def start(self):
        print('validating e2xgrader metadata')
