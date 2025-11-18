#
#  NASA Docket No. GSC-18,719-1, and identified as "core Flight System: Bootes"
#
#  Copyright (c) 2020 United States Government as represented by the
#  Administrator of the National Aeronautics and Space Administration.
#  All Rights Reserved.
#
#  Licensed under the Apache License, Version 2.0 (the "License"); you may
#  not use this file except in compliance with the License. You may obtain
#  a copy of the License at http://www.apache.org/licenses/LICENSE-2.0
#
#  Unless required by applicable law or agreed to in writing, software
#  distributed under the License is distributed on an "AS IS" BASIS,
#  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
#  See the License for the specific language governing permissions and
#  limitations under the License.
#

# Web Edition Version Information
_cFS_GrndSys_Web_build_number = 1
_cFS_GrndSys_Web_build_baseline = "2.1"
_cFS_GrndSys_Web_build_dev_baseline = "web-edition"
_cFS_GrndSys_Web_build_dev_cycle = "alpha"
_cFS_GrndSys_Web_build_codename = "Phoenix"

# Version Number Definitions
_cFS_GrndSys_Web_MAJOR = 2
_cFS_GrndSys_Web_MINOR = 1
_cFS_GrndSys_Web_REVISION = 0

# Mission revision
_cFS_GrndSys_Web_MISSIONREV = 1

# Development Build format for __version__
__version__ = "+".join((_cFS_GrndSys_Web_build_baseline, 
                        _cFS_GrndSys_Web_build_dev_baseline + 
                        "_dev" + str(_cFS_GrndSys_Web_build_number)))

# Development Build format for __version_string__
_version_string = " cFS-GroundSystem Web Edition DEVELOPMENT BUILD\n " + __version__
